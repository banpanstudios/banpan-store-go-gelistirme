'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, developerProfiles, packageUploadVerifications, publishRequests } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { deletePackageBlob, isPrivatePackageBlob, preparePrivatePackage, preparePublicPackage } from '@/lib/blob-packages'
import { isAccountRestricted } from '@/lib/account-access'
import { randomInt } from 'node:crypto'
import { runPublishSecurityWorkflow } from '@/lib/security/workflow'

async function userId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış. İşlem yapılamıyor.')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup')
  return session.user.id
}

async function getAppSubmissionBlockReason() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açmanız gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış. İşlem yapılamıyor.')
  if (!session.user.twoFactorEnabled) return 'Uygulama yayımlamadan önce zorunlu iki adımlı doğrulamayı etkinleştir.'
  const [settings] = await db.select().from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  if (settings?.allowAppSubmissions === false) return 'Yeni uygulama başvuruları şu anda yönetici tarafından duraklatıldı.'
  if (settings?.requireVerifiedDevelopers !== false && !session.user.emailVerified) return 'Uygulamalar yüklemek için BANPAN Store Go hesabınızın doğrulanması gereklidir.'
  return null
}

export async function createApp(formData: FormData) {
  const ownerId = await userId()
  const blockReason = await getAppSubmissionBlockReason()
  if (blockReason) return { ok: false as const, error: blockReason }
  const name = String(formData.get('name') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || 'Productivity')
  const version = String(formData.get('version') || '1.0.0').trim()
  const packageUrl = String(formData.get('packageUrl') || '')
  const packageName = String(formData.get('packageName') || '').trim()
  const packageFileName = String(formData.get('packageFileName') || '').trim()
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 2000) throw new Error('Uygulama adı veya açıklaması geçersiz.')
  if (!/^[a-zA-Z0-9._-]{2,100}$/.test(packageName)) throw new Error('Paket adı 2–100 karakter olmalı; harf, sayı, nokta, alt çizgi ve tire kullan.')
  if (!packageFileName || packageFileName.length > 180 || /[\\/\u0000-\u001f]/.test(packageFileName)) throw new Error('Paket dosya adı geçersiz.')
  if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) return { ok: false as const, error: 'Sürümü 1.2.3 biçiminde gir.' }
  let parsedPackageUrl: URL
  try {
    parsedPackageUrl = new URL(packageUrl)
  } catch {
    throw new Error('Önce uygulama paketini yükle.')
  }
  if (!isPrivatePackageBlob(parsedPackageUrl.toString(), `/packages/${ownerId}/`) || !/\.zip$/i.test(parsedPackageUrl.pathname)) {
    throw new Error('Yalnızca private depoya hesabınızdan yüklenen mağaza ZIP paketleri kabul edilir. APK ve MSIX desteklenmez.')
  }
  const [verifiedPackage] = await db.select().from(packageUploadVerifications).where(and(eq(packageUploadVerifications.packageUrl, packageUrl), eq(packageUploadVerifications.userId, ownerId))).limit(1)
  if (!verifiedPackage?.formatVerified || !verifiedPackage.signatureVerified) return { ok: false as const, error: 'Paket yüklemesi tamamlanmadan önce geliştirici imzası doğrulanmadı. Anahtarı kontrol edip yeniden yükle.' }
  if (verifiedPackage.packageName !== packageName || verifiedPackage.packageFileName !== packageFileName) return { ok: false as const, error: 'İmzalı paket bilgileri yükleme başvurusuyla eşleşmiyor.' }
  const id = crypto.randomUUID()
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id.slice(0, 6)}`
  await db.transaction(async (tx) => {
    await tx.insert(apps).values({ id, userId: ownerId, name, slug, category, description, icon: name.slice(0, 1).toUpperCase(), version, packageUrl, packageName, packageFileName, packageFormat: verifiedPackage.packageFormat, packageFormatVerified: true, packageSha256: verifiedPackage.packageSha256, packageSignature: verifiedPackage.packageSignature, packageSigningPublicKey: verifiedPackage.signingPublicKey, packageSignatureVerified: true })
    await tx.delete(packageUploadVerifications).where(and(eq(packageUploadVerifications.packageUrl, packageUrl), eq(packageUploadVerifications.userId, ownerId)))
  })
  revalidatePath('/')
  revalidatePath('/publish')
  return { ok: true as const, id }
}

export async function deleteApp(appId: string) {
  const ownerId = await userId()
  const owned = await db.select({ packageUrl: apps.packageUrl }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  if (owned.length === 0) throw new Error('Bu uygulamayı silme yetkiniz yok.')
  if (owned[0].packageUrl) await deletePackageBlob(owned[0].packageUrl)
  await db.delete(publishRequests).where(and(eq(publishRequests.appId, appId), eq(publishRequests.userId, ownerId)))
  await db.delete(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  revalidatePath('/')
}

export async function unpublishApp(appId: string) {
  const ownerId = await userId()
  const [owned] = await db.select({ packageUrl: apps.packageUrl }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'published'))).limit(1)
  if (!owned) throw new Error('Yalnızca yayındaki kendi uygulamanı yayından kaldırabilirsin.')
  const privatePackage = owned.packageUrl ? await preparePrivatePackage(owned.packageUrl) : null
  const result = await db.update(apps).set({ status: 'draft', packageUrl: privatePackage?.url ?? owned.packageUrl, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'published'))).returning({ id: apps.id })
  if (result.length === 0) {
    if (privatePackage?.publicSource) await deletePackageBlob(privatePackage.url)
    throw new Error('Uygulama durumu değişti; yeniden deneyin.')
  }
  if (privatePackage?.publicSource) {
    try {
      await deletePackageBlob(privatePackage.publicSource)
    } catch {
      await db.update(apps).set({ status: 'published', packageUrl: owned.packageUrl, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'draft')))
      throw new Error('Public paket kaldırılmadı; uygulama yayında tutuldu. Lütfen yeniden deneyin.')
    }
  }
  await db.update(publishRequests).set({ status: 'withdrawn' }).where(and(eq(publishRequests.appId, appId), eq(publishRequests.userId, ownerId)))
  revalidatePath('/')
  revalidatePath('/publish')
}

function parseScreenshots(raw: string, ownerId: string) {
  let list: unknown
  try { list = JSON.parse(raw) } catch { throw new Error('Ekran görüntüleri okunamadı.') }
  if (!Array.isArray(list) || list.length > 8) throw new Error('En fazla 8 ekran görüntüsü yükleyebilirsin.')
  return list.map((item) => {
    const url = new URL(String(item))
    if (url.protocol !== 'https:' || url.search || url.hash || !url.hostname.endsWith('.public.blob.vercel-storage.com') || !url.pathname.startsWith(`/screenshots/${ownerId}/`) || !/\.(png|jpe?g|webp)$/i.test(url.pathname)) throw new Error('Ekran görüntüsü adresi geçersiz.')
    return url.toString()
  })
}

function validatePreviewUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed.length > 500) throw new Error('Web önizleme adresi çok uzun.')
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Web önizleme adresi geçerli bir HTTPS adresi olmalı.')
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('Web önizleme adresi güvenlik için HTTPS olmalı.')
  return parsed.toString()
}

export async function submitPublishRequest(formData: FormData) {
  const ownerId = await userId()
  const blockReason = await getAppSubmissionBlockReason()
  if (blockReason) return { ok: false as const, error: blockReason }
  const appId = String(formData.get('appId'))
  const owned = await db.select({ id: apps.id, status: apps.status, packageUrl: apps.packageUrl, packageName: apps.packageName, packageFileName: apps.packageFileName, packageSignatureVerified: apps.packageSignatureVerified, packageSha256: apps.packageSha256 }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId))).limit(1)
  if (!owned[0] || !['draft', 'rejected'].includes(owned[0].status)) throw new Error('Bu uygulama için yayın başvurusu gönderilemiyor.')
  const pricing = String(formData.get('pricing') || 'Ücretsiz')
  const crexPrice = Number(formData.get('crexPrice') || 0)
  if (!['Ücretsiz', 'Ücretli'].includes(pricing) || !Number.isSafeInteger(crexPrice) || (pricing === 'Ücretli' && (crexPrice < 1 || crexPrice > 100000))) throw new Error('Uygulama fiyatı geçersiz.')
  const submissionId = randomInt(10_000_000_000, 100_000_000_000).toString()
  if (!owned[0].packageUrl) throw new Error('İnceleme için yüklenmiş bir paket bulunamadı.')
  if (!owned[0].packageSignatureVerified) throw new Error('İnceleme başvurusu için paketi geliştirici özel anahtarınla imzala ve yeniden yükle.')
  const publishMode = String(formData.get('publishMode') || 'immediate')
  if (!['immediate', 'scheduled', 'after_certification'].includes(publishMode)) throw new Error('Yayın tercihi geçersiz.')
  let scheduledPublishAt: Date | null = null
  if (publishMode === 'scheduled') {
    scheduledPublishAt = new Date(String(formData.get('scheduledPublishAt') || ''))
    if (Number.isNaN(scheduledPublishAt.getTime()) || scheduledPublishAt.getTime() < Date.now() + 60_000 || scheduledPublishAt.getTime() > Date.now() + 365 * 86_400_000) throw new Error('Yayın tarihi gelecekte ve en fazla 1 yıl içinde olmalı.')
  }
  const screenshots = parseScreenshots(String(formData.get('screenshots') || '[]'), ownerId)
  if (screenshots.length < 2) throw new Error('Sertifikasyon incelemesi için en az 2 ekran görüntüsü yükle.')
  const [accessProfile] = await db.select({ active: developerProfiles.accessKeyActive }).from(developerProfiles).where(eq(developerProfiles.userId, ownerId)).limit(1)
  if (!accessProfile?.active) throw new Error('Geliştirici ayarlarından erişim anahtarını oluşturup etkinleştirmeden başvuru gönderemezsin.')
  const uploadReason = String(formData.get('packageReason') ?? '').trim()
  const submittedPackageName = String(formData.get('packageName') ?? owned[0].packageName).trim()
  if (uploadReason.length < 10 || uploadReason.length > 1200) throw new Error('Paketin amacını 10–1200 karakter arasında açıkla.')
  if (!/^[a-zA-Z0-9._-]{2,100}$/.test(submittedPackageName)) throw new Error('Paket adı biçimi geçersiz.')
  const packageFileName = owned[0].packageFileName || new URL(owned[0].packageUrl).pathname.split('/').pop() || ''
  let workflowResult: Awaited<ReturnType<typeof runPublishSecurityWorkflow>>
  try {
    workflowResult = await runPublishSecurityWorkflow(appId, { actor: 'developer', actorId: ownerId })
  } catch (cause) {
    const reason = cause instanceof Error ? cause.message : 'Paket güvenlik ve imzalama akışını geçemedi.'
    await db.update(apps).set({ status: 'draft', reviewStage: 'security_failed', reviewReason: reason, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
    revalidatePath('/')
    revalidatePath('/publish')
    return { ok: false as const, error: reason }
  }
  const verifiedFormat = 'ZIP' as const
  await db.update(apps).set({ packageFormat: verifiedFormat, packageFormatVerified: true, packageFileName, packageName: submittedPackageName, reviewStage: 'certification', reviewReason: null, screenshots, scheduledPublishAt, metaVerifierPassed: true, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  const answers = {
    submissionId,
    publishMode,
    scheduledPublishAt: scheduledPublishAt?.toISOString() ?? null,
    screenshots,
    metaVerifierPassed: true,
    packageName: submittedPackageName,
    packageFileName,
    packageFormat: verifiedFormat,
    packageFormatVerified: true,
    packageSignatureVerified: owned[0].packageSignatureVerified,
    packageSha256: owned[0].packageSha256,
    packageReason: uploadReason,
    content: String(formData.get('content') || ''),
    privacy: String(formData.get('privacy') || ''),
    permissions: String(formData.get('permissions') || ''),
    support: String(formData.get('support') || ''),
    developerName: String(formData.get('developerName') || ''),
    developerLogo: String(formData.get('developerLogo') || ''),
    reason: String(formData.get('reason') || ''),
    highlights: String(formData.get('highlights') || ''),
    copyright: String(formData.get('copyright') || ''),
    legalTerms: String(formData.get('legalTerms') || ''),
    ageRating: String(formData.get('ageRating') || ''),
    policyUrl: String(formData.get('policyUrl') || ''),
    collectedData: String(formData.get('collectedData') || ''),
    pricing,
    crexPrice: pricing === 'Ücretli' ? crexPrice : 0,
    inAppPurchases: String(formData.get('inAppPurchases') || 'Hayır'),
    regions: String(formData.get('regions') || 'Tüm ülkeler'),
    previewUrl: validatePreviewUrl(String(formData.get('previewUrl') || '')),
  }
  const privatePackage = owned[0].packageUrl ? await preparePrivatePackage(owned[0].packageUrl) : null
  try {
    await db.transaction(async (tx) => {
      await tx.insert(publishRequests).values({ id: crypto.randomUUID(), appId, userId: ownerId, answers })
      const submitted = await tx.update(apps).set({ status: 'pending_review', packageUrl: privatePackage?.url ?? owned[0].packageUrl, reviewStage: 'certification', reviewReason: null, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, owned[0].status))).returning({ id: apps.id })
      if (submitted.length === 0) throw new Error('Uygulama durumu değişti; yeniden deneyin.')
    })
  } catch (cause) {
    if (privatePackage?.publicSource) await deletePackageBlob(privatePackage.url).catch(() => undefined)
    throw cause
  }
  if (privatePackage?.publicSource) {
    try {
      await deletePackageBlob(privatePackage.publicSource)
    } catch {
      await db.update(apps).set({ status: owned[0].status, packageUrl: owned[0].packageUrl, updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'pending_review')))
      await db.update(publishRequests).set({ status: 'withdrawn' }).where(and(eq(publishRequests.appId, appId), eq(publishRequests.userId, ownerId), eq(publishRequests.status, 'pending')))
      throw new Error('Public paket kaldırılamadı; başvuru gönderilmedi.')
    }
  }
  revalidatePath('/')
  return { ok: true as const, submissionId }
}

export async function publishApprovedApp(appId: string) {
  const ownerId = await userId()
  const [owned] = await db.select({ packageUrl: apps.packageUrl }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'approved_waiting'))).limit(1)
  if (!owned) throw new Error('Yalnızca sertifikasyonu geçmiş uygulamalar yayınlanabilir.')
  const publicPackage = owned.packageUrl ? await preparePublicPackage(owned.packageUrl) : null
  const result = await db.update(apps).set({ status: 'published', packageUrl: publicPackage?.url ?? owned.packageUrl, reviewStage: 'published', updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'approved_waiting'))).returning({ id: apps.id })
  if (result.length === 0) {
    if (publicPackage?.privateSource) await deletePackageBlob(publicPackage.url)
    throw new Error('Uygulama durumu değişti; yeniden deneyin.')
  }
  if (publicPackage?.privateSource) await deletePackageBlob(publicPackage.privateSource).catch(() => undefined)
  revalidatePath('/')
  revalidatePath('/developer/apps')
  revalidatePath('/developer/panel')
}
