import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { isAccountRestricted } from '@/lib/account-access'

const maxPackageSize = 250 * 1024 * 1024
const allowedContentTypes = [
  'application/vnd.android.package-archive',
  'application/octet-stream',
  'application/x-msdownload',
  'application/vnd.microsoft.portable-executable',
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

  try {
    const body = (await request.json()) as HandleUploadBody
    const ownerPrefix = `packages/${session.user.id}/`
    const response = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith(ownerPrefix) || pathname.includes('..')) {
          throw new Error('Paket yolu geçersiz.')
        }

        const filename = pathname.slice(ownerPrefix.length)
        if (!/^[a-zA-Z0-9_-]+\.(apk|exe|zip)$/i.test(filename)) {
          throw new Error('Yalnızca APK, EXE veya ZIP paketleri yüklenebilir.')
        }

        return {
          allowedContentTypes,
          maximumSizeInBytes: maxPackageSize,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify({ userId: session.user.id }),
        }
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = tokenPayload ? (JSON.parse(tokenPayload) as { userId?: string }) : null
        if (!payload?.userId || !blob.pathname.startsWith(`packages/${payload.userId}/`)) {
          throw new Error('Yükleme sahibi doğrulanamadı.')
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
    return NextResponse.json({ error: 'Paket yükleme isteği doğrulanamadı. APK, EXE veya ZIP biçimini ve 250 MB sınırını kontrol et.' }, { status: 400 })
  }
}
