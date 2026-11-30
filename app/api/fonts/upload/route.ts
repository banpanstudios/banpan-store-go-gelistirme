import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { isAccountRestricted } from '@/lib/account-access'

const acceptedTypes = ['font/otf', 'font/ttf', 'font/woff', 'font/woff2', 'application/font-sfnt', 'application/octet-stream']

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Hesap askıya alınmış veya kapatılmış.' }, { status: 403 })
  if (!session.user.emailVerified) return NextResponse.json({ error: 'Yazı tipi yüklemek için doğrulanmış hesap gerekiyor.' }, { status: 403 })
  try {
    const body = (await request.json()) as HandleUploadBody
    const prefix = `fonts/${session.user.id}/`
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(prefix) || pathname.includes('..') || !/^[a-zA-Z0-9_-]+\.(otf|ttf|woff2?)$/i.test(pathname.slice(prefix.length))) throw new Error('Dosya yolu geçersiz.')
        return { allowedContentTypes: acceptedTypes, maximumSizeInBytes: 20 * 1024 * 1024, addRandomSuffix: false, tokenPayload: JSON.stringify({ userId: session.user.id }) }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = tokenPayload ? JSON.parse(tokenPayload) as { userId?: string } : null
        if (!payload?.userId || !blob.pathname.startsWith(`fonts/${payload.userId}/`)) throw new Error('Yükleme sahibi doğrulanamadı.')
      },
    })
    return NextResponse.json(response)
  } catch {
    return NextResponse.json({ error: 'Yükleme isteği doğrulanamadı. WOFF, WOFF2, OTF veya TTF dosyası (en fazla 20 MB) seç.' }, { status: 400 })
  }
}
