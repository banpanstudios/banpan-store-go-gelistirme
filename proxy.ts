import { NextResponse, type NextRequest } from 'next/server'
import { isBanpanSoftwareHost, isDeveloperPortalPath, isPartnerPortalHost, normalizeRequestHost, PARTNER_PORTAL_ORIGIN } from '@/lib/developer-portal'

const ADMIN_PORTAL_HOST = 'live.go.store.banpansoftware.com'
const PARTNER_PORTAL_HOME = '/developer/panel'

export function proxy(request: NextRequest) {
  const hostname = normalizeRequestHost(request.headers.get('host'))
  const { pathname, search } = request.nextUrl

  if (hostname === ADMIN_PORTAL_HOST && pathname === '/') {
    const url = request.nextUrl.clone()
    url.pathname = '/admin/login'
    url.search = ''
    return NextResponse.redirect(url)
  }

  if (isPartnerPortalHost(hostname)) {
    if (pathname === '/') {
      const url = request.nextUrl.clone()
      url.pathname = PARTNER_PORTAL_HOME
      url.search = ''
      return NextResponse.redirect(url)
    }
    return NextResponse.next()
  }

  if (isBanpanSoftwareHost(hostname) && isDeveloperPortalPath(pathname)) {
    return NextResponse.redirect(new URL(`${pathname}${search}`, PARTNER_PORTAL_ORIGIN), 308)
  }

  return NextResponse.next()
}

export const config = {
  matcher: ['/', '/developer', '/developer/:path*', '/publish', '/publish/:path*'],
}
