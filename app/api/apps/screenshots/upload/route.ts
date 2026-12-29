import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'

const maxScreenshotSize = 8 * 1024 * 1024

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Hesap askıya alınmış veya kapatılmış.' }, { status: 403 })
  try {
    const body = (await request.json()) as HandleUploadBody
    const ownerPrefix = `screenshots/${session.user.id}/`
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(ownerPrefix) || pathname.includes('..') || !/^[a-zA-Z0-9._-]+\.(png|jpe?g|webp)$/i.test(pathname.slice(ownerPrefix.length))) throw new Error('Ekran görüntüsü yolu geçersiz.')
        return { allowedContentTypes: ['image/png', 'image/jpeg', 'image/webp'], maximumSizeInBytes: maxScreenshotSize, addRandomSuffix: false }
      },
      onUploadCompleted: async () => {},
    })
    return NextResponse.json(response)
  } catch {
    return NextResponse.json({ error: 'Ekran görüntüsü yüklenemedi. PNG, JPG veya WebP ve en fazla 8 MB kullan.' }, { status: 400 })
  }
}
