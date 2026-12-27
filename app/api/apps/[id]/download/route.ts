import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, appDownloadEvents, apps, crexLedger, crexPurchases, publishRequests, userContactDetails } from '@/lib/db/schema'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { isAccountRestricted } from '@/lib/account-access'
import { and, eq, isNull, lte, or } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { verifyPackageArtifact } from '@/lib/package-validation'
import { verifyAppSecurityState } from '@/lib/security/workflow'
import { isAllowedSignedArtifactUrl } from '@/lib/security/windows-signing-client'

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return Response.json({ error: 'İndirmek için giriş yapmalısınız.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) {
    return Response.json({ error: 'Hesap kısıtlı olduğu için indirme yapılamıyor.' }, { status: 403 })
  }

  const { id } = await params
  const [app] = await db
    .select({
      id: apps.id,
      ownerId: apps.userId,
      name: apps.name,
      packageUrl: apps.packageUrl,
      source: apps.source,
      packageSha256: apps.packageSha256,
      packageFileType: apps.packageFileType,
      banpanSignature: apps.banpanSignature,
      banpanSignatureVerified: apps.banpanSignatureVerified,
      authenticodeStatus: apps.authenticodeStatus,
      authenticodeSignedUrl: apps.authenticodeSignedUrl,
      authenticodeSha256: apps.authenticodeSha256,
      authenticodeCertificateSubject: apps.authenticodeCertificateSubject,
      authenticodeCertificateThumbprint: apps.authenticodeCertificateThumbprint,
      authenticodePublisher: apps.authenticodePublisher,
      packageManifestPublisher: apps.packageManifestPublisher,
      answers: publishRequests.answers,
    })
    .from(apps)
    .leftJoin(publishRequests, eq(publishRequests.appId, apps.id))
    .where(and(eq(apps.id, id), eq(apps.status, 'published'), or(isNull(apps.storeHiddenUntil), lte(apps.storeHiddenUntil, new Date()))))
    .limit(1)

  if (!app?.packageUrl) return Response.json({ error: 'Yayınlanmış indirilebilir paket bulunamadı.' }, { status: 404 })
  if (app.ownerId === session.user.id) return Response.json({ error: 'Kendi uygulamanızı bu indirme bağlantısından indiremezsiniz.' }, { status: 403 })

  const details = (app.answers ?? {}) as Record<string, unknown>
  if (details.pricing === 'Ücretli') {
    const [purchase] = await db
      .select({ id: crexPurchases.id })
      .from(crexPurchases)
      .where(and(eq(crexPurchases.userId, session.user.id), eq(crexPurchases.appId, id)))
      .limit(1)
    if (!purchase) return Response.json({ error: 'Ücretli uygulamayı indirmek için önce Crex ile satın almalısınız.' }, { status: 403 })
  }

  const legacy = !app.packageFileType && !app.authenticodeStatus && !app.banpanSignature
  if (!legacy) {
    const securityState = await verifyAppSecurityState(app.id)
    if (!securityState.eligible) {
      return Response.json({ error: `Güvenlik doğrulaması tamamlanmadan indirme başlatılamaz: ${securityState.reason}` }, { status: 409 })
    }
  }

  let packageUrl: URL
  const useSignedArtifact = !legacy && app.authenticodeStatus === 'signed' && Boolean(app.authenticodeSignedUrl)
  try {
    packageUrl = new URL(useSignedArtifact ? app.authenticodeSignedUrl : app.packageUrl)
  } catch {
    return Response.json({ error: 'Uygulama paketi için geçerli bir indirme adresi bulunamadı.' }, { status: 502 })
  }

  const originalUrl = new URL(app.packageUrl)
  const extension = originalUrl.pathname.match(/\.(msix|zip|exe|dll)$/i)?.[1]?.toLowerCase()
  if (!extension) return Response.json({ error: 'Uygulama paketi yalnızca geçerli MSIX, PWA ZIP, EXE veya DLL olabilir.' }, { status: 502 })

  if (useSignedArtifact) {
    if (!isAllowedSignedArtifactUrl(app.authenticodeSignedUrl ?? '')) {
      return Response.json({ error: 'İmzalı paket adresi güvenli imzalama servisi alanında değil.' }, { status: 502 })
    }
  } else {
    const adminUploaded = app.source === 'admin'
    const allowedPrefix = adminUploaded ? '/packages/admin/' : '/packages/'
    if (packageUrl.protocol !== 'https:' || packageUrl.port || packageUrl.username || packageUrl.password || packageUrl.search || packageUrl.hash || !packageUrl.hostname.endsWith('.public.blob.vercel-storage.com') || !packageUrl.pathname.startsWith(allowedPrefix)) {
      return Response.json({ error: 'Uygulama paketi yalnızca güvenli mağaza depolamasından indirilebilir.' }, { status: 502 })
    }
    if (legacy && !adminUploaded) {
      try {
        const packageFileName = packageUrl.pathname.split('/').pop() ?? ''
        await verifyPackageArtifact(packageUrl.toString(), packageFileName)
      } catch {
        return Response.json({ error: 'Uygulama paketi MSIX/PWA ön işlem denetimini geçemedi.' }, { status: 502 })
      }
    }
  }

  let packageResponse: Response
  try {
    packageResponse = await fetch(packageUrl, { cache: 'no-store', redirect: 'error' })
  } catch {
    return Response.json({ error: 'Paket sunucusuna şu anda ulaşılamıyor. Lütfen daha sonra tekrar deneyin.' }, { status: 502 })
  }
  if (!packageResponse.ok || !packageResponse.body) {
    return Response.json({ error: 'Uygulama paketi şu anda indirilemiyor.' }, { status: 502 })
  }

  await db.transaction(async (tx) => {
    const downloadEventId = crypto.randomUUID()
    await tx.insert(appDownloadEvents).values({ id: downloadEventId, appId: id, userId: session.user.id })
    const [settings] = await tx.select({ downloadReward: adminSettings.downloadReward }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
    const downloadReward = Math.max(0, settings?.downloadReward ?? 2)
    const [contactDetails] = await tx.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1)
    if (downloadReward > 0 && isCrexAccountComplete(contactDetails)) {
      await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId: session.user.id, amount: downloadReward, reason: 'download_reward', referenceId: downloadEventId })
    }
  })
  revalidatePath('/')

  const safeName = app.name.replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-|-$/g, '') || 'application'
  const filename = `${safeName}.${extension}`
  const responseHeaders = new Headers({
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-BANPAN-Package-SHA256': useSignedArtifact ? (app.authenticodeSha256 || '') : (app.packageSha256 || ''),
    'X-BANPAN-Publisher': encodeURIComponent(useSignedArtifact ? (app.authenticodePublisher || app.packageManifestPublisher || '') : (app.packageManifestPublisher || '')),
    'X-BANPAN-Certificate-Subject': encodeURIComponent(useSignedArtifact ? (app.authenticodeCertificateSubject || '') : ''),
    'X-BANPAN-Certificate-Thumbprint': useSignedArtifact ? (app.authenticodeCertificateThumbprint || '') : '',
    'X-BANPAN-Authenticode': useSignedArtifact ? 'signed' : (app.authenticodeStatus || 'not_required'),
  })
  const contentLength = packageResponse.headers.get('content-length')
  if (contentLength) responseHeaders.set('Content-Length', contentLength)

  return new Response(packageResponse.body, { headers: responseHeaders })
}
