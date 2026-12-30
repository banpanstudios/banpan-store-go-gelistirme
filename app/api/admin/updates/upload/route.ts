import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { createPrivatePackageUploadToken, deletePackageBlob, isPrivatePackageBlob } from '@/lib/blob-packages'
import { requireAdmin } from '@/app/actions/admin'
import { verifyPackageArtifact } from '@/lib/package-validation'
import { NextResponse } from 'next/server'

export const maxDuration = 120

const maxPackageSize = 250 * 1024 * 1024
const allowedContentTypes = ['application/octet-stream', 'application/vnd.ms-appx', 'application/msix', 'application/zip', 'application/x-zip-compressed']

function readMetadata(value: string | null | undefined) {
  if (!value || value.length > 6000) throw new Error('Sürüm bilgileri okunamadı.')
  let parsed: { version?: unknown; title?: unknown; releaseNotes?: unknown; packageFileName?: unknown }
  try {
    parsed = JSON.parse(value) as typeof parsed
  } catch {
    throw new Error('Sürüm bilgileri geçersiz.')
  }
  const version = typeof parsed.version === 'string' ? parsed.version.trim() : ''
  const title = typeof parsed.title === 'string' ? parsed.title.trim() : ''
  const releaseNotes = typeof parsed.releaseNotes === 'string' ? parsed.releaseNotes.trim() : ''
  const packageFileName = typeof parsed.packageFileName === 'string' ? parsed.packageFileName.trim() : ''
  if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version) || title.length < 2 || title.length > 120 || releaseNotes.length < 10 || releaseNotes.length > 2000 || !packageFileName || packageFileName.length > 180 || /[\\/\u0000-\u001f]/.test(packageFileName) || !/\.(msix|zip)$/i.test(packageFileName)) {
    throw new Error('Sürüm, başlık, notlar veya MSIX/PWA dosya adı geçersiz.')
  }
  return { version, title, releaseNotes, packageFileName }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as HandleUploadPresignedBody
    const response = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname, clientPayload) => {
        await requireAdmin()
        if (!/^store-updates\/[a-zA-Z0-9._-]+\.(msix|zip)$/i.test(pathname) || pathname.includes('..')) throw new Error('Güncelleme paketi yolu geçersiz.')
        const metadata = readMetadata(clientPayload)
        const storageExtension = pathname.split('.').pop()?.toLowerCase()
        const packageExtension = metadata.packageFileName.split('.').pop()?.toLowerCase()
        if (storageExtension !== packageExtension) throw new Error('Paket adı ile dosya uzantısı eşleşmiyor.')
        const tokenPayload = JSON.stringify(metadata)
        const token = await createPrivatePackageUploadToken({ pathname, allowedContentTypes, maximumSizeInBytes: maxPackageSize })
        return { token, urlOptions: { tokenPayload, allowedContentTypes, maximumSizeInBytes: maxPackageSize, addRandomSuffix: false } }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const metadata = readMetadata(tokenPayload)
        if (!isPrivatePackageBlob(blob.url, '/store-updates/')) throw new Error('Güncelleme private depoya yüklenmedi.')
        try {
          await verifyPackageArtifact(blob.url, metadata.packageFileName)
        } catch (cause) {
          try { await deletePackageBlob(blob.url) } catch {}
          throw cause
        }
      },
    })
    return NextResponse.json(response)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : ''
    const status = /unauthorized|forbidden|admin/i.test(message) ? 403 : 400
    return NextResponse.json({ error: status === 403 ? 'Yönetici oturumu doğrulanamadı.' : message || 'Paket yükleme isteği doğrulanamadı. Yalnızca doğru MSIX/PWA ZIP paketleri ve 250 MB sınırı kabul edilir.' }, { status })
  }
}
