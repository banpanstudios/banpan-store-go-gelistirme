import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { isAccountRestricted } from '@/lib/account-access'

const fontTypes = ['font/otf', 'font/ttf', 'font/woff', 'font/woff2', 'application/font-sfnt', 'application/octet-stream']
const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream']

function safeOwnerSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '')
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Hesap askıya alınmış veya kapatılmış.' }, { status: 403 })
  if (!session.user.emailVerified) return NextResponse.json({ error: 'Crex ürünü yüklemek için doğrulanmış hesap gerekiyor.' }, { status: 403 })

  try {
    const body = (await request.json()) as HandleUploadBody
    const ownerSegment = safeOwnerSegment(session.user.id)
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const category = clientPayload === 'font' || clientPayload === 'image' || clientPayload === 'preview' ? clientPayload : null
        if (!category) throw new Error('Ürün türü geçersiz.')
        const prefix = `crex/${ownerSegment}/${category}/`
        if (!pathname.startsWith(prefix) || pathname.includes('..')) throw new Error('Dosya yolu geçersiz.')
        const filename = pathname.slice(prefix.length)
        if (!/^[a-zA-Z0-9_-]+-[a-zA-Z0-9._-]+$/.test(filename)) throw new Error('Dosya adı geçersiz.')
        if (category === 'font' && !/\.(otf|ttf|woff2?)$/i.test(filename)) throw new Error('Yazı tipi biçimi desteklenmiyor.')
        if ((category === 'image' || category === 'preview') && !/\.(jpe?g|png|webp)$/i.test(filename)) throw new Error('Görsel biçimi desteklenmiyor.')
        const isFont = category === 'font'
        return {
          allowedContentTypes: isFont ? fontTypes : imageTypes,
          maximumSizeInBytes: category === 'preview' ? 4 * 1024 * 1024 : isFont ? 20 * 1024 * 1024 : 25 * 1024 * 1024,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify({ userId: session.user.id, category }),
        }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = tokenPayload ? JSON.parse(tokenPayload) as { userId?: string; category?: string } : null
        if (!payload?.userId || !payload.category || !blob.pathname.startsWith(`crex/${safeOwnerSegment(payload.userId)}/${payload.category}/`)) throw new Error('Yükleme sahibi doğrulanamadı.')
      },
    })
    return NextResponse.json(response)
  } catch (cause) {
    const causeStatus = typeof cause === 'object' && cause !== null
      ? Number('statusCode' in cause ? cause.statusCode : 'status' in cause ? cause.status : 0)
      : 0
    const statusCode = causeStatus || (cause instanceof Error && /\b401\b|unauthorized/i.test(cause.message) ? 401 : 0)
    if (statusCode === 401) return NextResponse.json({ error: 'Yükleme yetkilendirmesi başarısız oldu. Oturumunu yenileyip tekrar dene.' }, { status: 401 })
    return NextResponse.json({ error: 'Dosya yükleme isteği doğrulanamadı. Oturumunu ve seçtiğin dosya türünü kontrol et.' }, { status: 400 })
  }
}
