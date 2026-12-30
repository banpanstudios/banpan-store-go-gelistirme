import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { createPrivatePackageUploadToken, deletePackageBlob, isPrivatePackageBlob } from '@/lib/blob-packages'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { developerProfiles, packageUploadVerifications } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { verifyPackageArtifact } from '@/lib/package-validation'
import { verifyDeveloperDigestSignature, verifyDeveloperPackageSignature } from '@/lib/package-signing'

export const maxDuration = 60

const maxPackageSize = 250 * 1024 * 1024
const allowedContentTypes = [
  'application/octet-stream',
  'application/zip',
  'application/x-zip-compressed',
]

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  }

  if (await isAccountRestricted(session.user.id)) {
    return NextResponse.json({ error: 'Hesap askıya alınmış veya kapatılmış.' }, { status: 403 })
  }

  if (!session.user.emailVerified) {
    return NextResponse.json({ error: 'Paket yüklemek için doğrulanmış hesap gerekiyor.' }, { status: 403 })
  }
  if (!session.user.twoFactorEnabled) {
    return NextResponse.json({ error: 'Paket yüklemeden önce iki adımlı doğrulamayı etkinleştir.' }, { status: 403 })
  }

  try {
    const body = (await request.json()) as HandleUploadPresignedBody
    const ownerPrefix = `packages/${session.user.id}/`
    const response = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        if (!pathname.startsWith(ownerPrefix) || pathname.includes('..')) throw new Error('Paket yolu geçersiz.')
        if (clientPayload && clientPayload.length > 8000) throw new Error('Geliştirici imza bilgileri fazla uzun.')
        const storageFileName = pathname.slice(ownerPrefix.length)
        if (!/^[a-zA-Z0-9._-]+\.zip$/i.test(storageFileName)) throw new Error('Yalnızca mağaza ZIP paketleri (.zip) yüklenebilir. APK kabul edilmez.')
        let submitted: { packageName?: unknown; packageFileName?: unknown; packageSha256?: unknown; packageSignature?: unknown }
        try {
          submitted = clientPayload ? JSON.parse(clientPayload) as typeof submitted : {}
        } catch {
          throw new Error('Geliştirici imza bilgileri okunamadı.')
        }
        const packageName = typeof submitted.packageName === 'string' ? submitted.packageName : ''
        const packageFileName = typeof submitted.packageFileName === 'string' ? submitted.packageFileName : ''
        const packageSha256 = typeof submitted.packageSha256 === 'string' ? submitted.packageSha256 : ''
        const packageSignature = typeof submitted.packageSignature === 'string' ? submitted.packageSignature : ''
        if (!/^[a-zA-Z0-9._-]{2,100}$/.test(packageName) || !packageFileName || packageFileName.length > 180 || /[\\/\u0000-\u001f]/.test(packageFileName) || !/^[a-f0-9]{64}$/i.test(packageSha256) || !/^[A-Za-z0-9_-]{86}$/.test(packageSignature)) {
          throw new Error('Paket adı veya geliştirici imza bilgileri geçersiz.')
        }
        const extension = packageFileName.split('.').pop()?.toLowerCase()
        const storageExtension = storageFileName.split('.').pop()?.toLowerCase()
        if (extension !== 'zip' || extension !== storageExtension) throw new Error('Paket dosya adı ile yüklenen uzantı eşleşmiyor.')
        const [developer] = await db.select({ signingPublicKey: developerProfiles.signingPublicKey, accessKeyActive: developerProfiles.accessKeyActive }).from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1)
        if (!developer?.accessKeyActive) throw new Error('Geliştirici erişim anahtarı aktif değil. Geliştirici ayarlarından erişim anahtarı oluştur.')
        if (!developer?.signingPublicKey) throw new Error('Geliştirici ayarlarından bir Ed25519 imza anahtarı oluştur.')
        verifyDeveloperDigestSignature({ expectedSha256: packageSha256, signature: packageSignature, publicKeyPem: developer.signingPublicKey })

        const tokenPayload = JSON.stringify({ userId: session.user.id, packageName, packageFileName, packageSha256, packageSignature, signingPublicKey: developer.signingPublicKey })
        const token = await createPrivatePackageUploadToken({ pathname, allowedContentTypes, maximumSizeInBytes: maxPackageSize })
        return { token, urlOptions: { tokenPayload, allowedContentTypes, maximumSizeInBytes: maxPackageSize, addRandomSuffix: false } }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = tokenPayload ? JSON.parse(tokenPayload) as { userId?: string; packageName?: string; packageFileName?: string; packageSha256?: string; packageSignature?: string; signingPublicKey?: string } : null
        if (!payload?.userId || !payload.packageName || !payload.packageFileName || !payload.packageSha256 || !payload.packageSignature || !payload.signingPublicKey || !blob.pathname.startsWith(`packages/${payload.userId}/`) || !isPrivatePackageBlob(blob.url, `/packages/${payload.userId}/`)) {
          throw new Error('Yükleme sahibi veya imza doğrulaması geçersiz.')
        }
        const storageFileName = blob.pathname.split('/').pop() ?? ''
        try {
          const format = await verifyPackageArtifact(blob.url, storageFileName)
          const signature = await verifyDeveloperPackageSignature({ packageUrl: blob.url, expectedSha256: payload.packageSha256, signature: payload.packageSignature, publicKeyPem: payload.signingPublicKey })
          await db.insert(packageUploadVerifications).values({ packageUrl: blob.url, userId: payload.userId, packageName: payload.packageName, packageFileName: payload.packageFileName, packageFormat: format.format, formatVerified: format.verified, packageSha256: signature.sha256, packageSignature: payload.packageSignature, signingPublicKey: payload.signingPublicKey, signatureVerified: signature.verified })
        } catch (cause) {
          try { await deletePackageBlob(blob.url) } catch {}
          throw cause
        }
      },
    })

    return NextResponse.json(response)
  } catch (cause) {
    const causeStatus = typeof cause === 'object' && cause !== null
      ? Number('statusCode' in cause ? cause.statusCode : 'status' in cause ? cause.status : 0)
      : 0
    const statusCode = causeStatus || (cause instanceof Error && /\b401\b|unauthorized/i.test(cause.message) ? 401 : 0)
    if (statusCode === 401) {
      return NextResponse.json({ error: 'Paket depolama yetkilendirmesi başarısız oldu. Oturumunu yenileyip tekrar dene.' }, { status: 401 })
    }
    const markerError = cause instanceof Error && /^(BANPAN TXT Meta Verifier|Geliştirici erişim anahtarı|Yalnızca mağaza ZIP)/.test(cause.message) ? cause.message : null
    return NextResponse.json({ error: markerError ?? 'Paket yükleme isteği doğrulanamadı. ZIP biçimini, banpan-meta-verifier.txt dosyasını ve 250 MB sınırını kontrol et.' }, { status: 400 })
  }
}
