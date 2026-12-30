import { handleUploadPresigned, type HandleUploadPresignedBody } from '@vercel/blob/client'
import { createPrivatePackageUploadToken } from '@/lib/blob-packages'
import { requireAdmin } from '@/app/actions/admin'
import { NextResponse } from 'next/server'

export const maxDuration = 120

const maxPackageSize = 250 * 1024 * 1024
const allowedContentTypes = ['application/octet-stream', 'application/vnd.ms-appx', 'application/msix', 'application/zip', 'application/x-zip-compressed']

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as HandleUploadPresignedBody
    const response = await handleUploadPresigned({
      body,
      request,
      getSignedToken: async (pathname) => {
        await requireAdmin()
        if (!/^packages\/admin\/[a-zA-Z0-9._-]+\.(msix|zip)$/i.test(pathname) || pathname.includes('..')) throw new Error('Yönetici uygulama paketi yolu geçersiz.')
        const tokenPayload = JSON.stringify({ admin: true })
        const token = await createPrivatePackageUploadToken({ pathname, allowedContentTypes, maximumSizeInBytes: maxPackageSize })
        return { token, urlOptions: { tokenPayload, allowedContentTypes, maximumSizeInBytes: maxPackageSize, addRandomSuffix: false } }
      },
      onUploadCompleted: async () => {
        // Admin uploads skip developer signature and review stages by design.
      },
    })
    return NextResponse.json(response)
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : ''
    const status = /unauthorized|forbidden|admin/i.test(message) ? 403 : 400
    return NextResponse.json({ error: status === 403 ? 'Yönetici oturumu doğrulanamadı.' : message || 'Yönetici uygulama paketi yüklenemedi. MSIX veya ZIP dosyası seç.' }, { status })
  }
}
