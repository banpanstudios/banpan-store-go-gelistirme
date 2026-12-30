import { randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { requireCrexAccountFor } from '@/lib/crex-server'
import { signBridgeToken, verifyBridgeToken, type StoreGoLinkState } from '@/lib/kubra-bridge'

function isAllowedKubraCallback(value: string) {
  let callback: URL
  try { callback = new URL(value) } catch { return false }
  if (!['/api/store-go/callback', '/api/auth/store-go-sso/callback'].includes(callback.pathname) || callback.search || callback.hash || callback.username || callback.password) return false

  const host = callback.hostname.toLowerCase()
  const productionHost = host === 'kubra-ai-kurulumu.vercel.app' || host === 'kubra-ai-kurulumu-banpan-corporation.vercel.app'
  const vercelPreviewHost = host.startsWith('kubra-ai-kurulumu-') && host.endsWith('-banpan-corporation.vercel.app')
  const v0PreviewHost = host.startsWith('kubra-ai-kurulumu-') && host.endsWith('.v0.build')
  const localHost = process.env.NODE_ENV === 'development' && host === 'localhost' && callback.port === '3000'

  return (callback.protocol === 'https:' && (productionHost || vercelPreviewHost || v0PreviewHost))
    || (callback.protocol === 'http:' && localHost)
}

function errorResponse(message: string, status: number) {
  return new Response(message, { status, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'text/plain; charset=utf-8' } })
}

export async function GET(request: Request) {
  const stateToken = new URL(request.url).searchParams.get('state')
  const state = verifyBridgeToken<StoreGoLinkState>(stateToken)
  const supportedPurpose = state?.purpose === 'storego-link' || state?.purpose === 'storego-sso'
  if (!state || !supportedPurpose || (state.purpose === 'storego-link' && !state.kubraUserId) || !state.nonce || !isAllowedKubraCallback(state.callbackUrl)) {
    return errorResponse('KÜBRA hesap bağlantısı doğrulanamadı. KÜBRA’dan yeniden başlat.', 400)
  }

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) {
    const returnPath = `${new URL(request.url).pathname}?state=${encodeURIComponent(stateToken ?? '')}`
    const signIn = new URL('/sign-in', request.url)
    signIn.searchParams.set('callbackURL', returnPath)
    const response = NextResponse.redirect(signIn, 303)
    response.headers.set('Cache-Control', 'no-store')
    response.headers.set('Referrer-Policy', 'no-referrer')
    return response
  }

  if (await isAccountRestricted(session.user.id)) return errorResponse('Store Go hesabı bu işlem için kullanılamıyor.', 403)
  if (!session.user.emailVerified) return errorResponse('KÜBRA’ya bağlamak için doğrulanmış Store Go e-posta hesabı gerekiyor.', 403)

  try {
    await requireCrexAccountFor(session.user.id)
  } catch {
    return errorResponse('KÜBRA’ya bağlamadan önce Store Go Crex hesabını tamamla.', 409)
  }

  const singleSignOn = state.purpose === 'storego-sso'
  const ticket = signBridgeToken({
    purpose: singleSignOn ? 'storego-sso' : 'storego-identity',
    ...(state.kubraUserId ? { kubraUserId: state.kubraUserId } : {}),
    storeGoUserId: session.user.id,
    storeGoEmail: session.user.email.trim().toLowerCase(),
    storeGoName: session.user.name,
    emailVerified: true,
    stateNonce: state.nonce,
    ticketId: randomUUID(),
    expiresAt: Date.now() + 2 * 60 * 1000,
  })
  const callback = new URL(state.callbackUrl)
  callback.searchParams.set('state', stateToken ?? '')
  callback.searchParams.set('ticket', ticket)
  const response = NextResponse.redirect(callback, 303)
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}
