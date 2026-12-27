import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'application/octet-stream']

function safeOwnerSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '')
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Hesap askıya alınmış veya kapatılmış.' }, { status: 403 })

  try {
    const body = (await request.json()) as HandleUploadBody
    const ownerSegment = safeOwnerSegment(session.user.id)
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const prefix = `ads/${ownerSegment}/`
        if (!pathname.startsWith(prefix) || pathname.includes('..')) throw new Error('Görsel yolu geçersiz.')
        const filename = pathname.slice(prefix.length)
        if (!/^[a-zA-Z0-9_-]+-[a-zA-Z0-9._-]+$/.test(filename) || !/\.(jpe?g|png|webp)$/i.test(filename)) throw new Error('Reklam görseli yalnızca JPG, PNG veya WebP olabilir.')
        return {
          allowedContentTypes: imageTypes,
          maximumSizeInBytes: 4 * 1024 * 1024,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify({ userId: session.user.id }),
        }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = tokenPayload ? JSON.parse(tokenPayload) as { userId?: string } : null
        if (!payload?.userId || !blob.pathname.startsWith(`ads/${safeOwnerSegment(payload.userId)}/`)) throw new Error('Yükleme sahibi doğrulanamadı.')
      },
    })
    return NextResponse.json(response)
  } catch (cause) {
    const causeStatus = typeof cause === 'object' && cause !== null
      ? Number('statusCode' in cause ? cause.statusCode : 'status' in cause ? cause.status : 0)
      : 0
    const statusCode = causeStatus || (cause instanceof Error && /\b401\b|unauthorized/i.test(cause.message) ? 401 : 0)
    if (statusCode === 401) return NextResponse.json({ error: 'Yükleme yetkilendirmesi başarısız oldu. Oturumunu yenileyip tekrar dene.' }, { status: 401 })
    return NextResponse.json({ error: 'Reklam görseli yüklenemedi. JPG, PNG veya WebP dosyası seç ve 4 MB sınırına dikkat et.' }, { status: 400 })
  }
}
