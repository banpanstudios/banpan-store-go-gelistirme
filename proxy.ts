import { NextResponse, type NextRequest } from 'next/server'

const ADMIN_PORTAL_HOST = 'live.go.store.banpansoftware.com'

export function proxy(request: NextRequest) {
  const hostname = (request.headers.get('host') ?? '').split(':')[0].toLowerCase()
  if (hostname === ADMIN_PORTAL_HOST) {
    const url = request.nextUrl.clone()
    url.pathname = '/admin/login'
    url.search = ''
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = {
  matcher: '/',
}
