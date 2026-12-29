import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'

const SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
  'better-auth.session_data',
  '__Secure-better-auth.session_data',
]

export async function GET(request: Request) {
  // Browsers and Next.js prefetch visible links; a prefetch must never end the session.
  const purpose = `${request.headers.get('purpose') ?? ''}${request.headers.get('sec-purpose') ?? ''}`.toLowerCase()
  if (request.headers.has('next-router-prefetch') || request.headers.has('rsc') || purpose.includes('prefetch')) {
    return new Response(null, { status: 204 })
  }

  const url = new URL(request.url)
  const target = url.searchParams.get('to')
  const destination = target === 'store' ? '/' : target === 'signout' ? '/sign-out' : '/sign-in'

  try {
    await auth.api.signOut({ headers: request.headers })
  } catch {
    // The response still expires the session cookies below, so the user is signed out even if revocation fails.
  }

  const response = NextResponse.redirect(new URL(destination, url.origin))
  for (const name of SESSION_COOKIE_NAMES) {
    response.cookies.set(name, '', { maxAge: 0, path: '/', httpOnly: true, secure: name.startsWith('__Secure-') })
  }
  return response
}
