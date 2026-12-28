export const PARTNER_PORTAL_HOST = 'partner.banpansoftware.com'
export const PARTNER_PORTAL_ORIGIN = `https://${PARTNER_PORTAL_HOST}`
export const STORE_PORTAL_ORIGIN = 'https://store.go.banpansoftware.com'

export function normalizeRequestHost(hostHeader: string | null | undefined) {
  return (hostHeader ?? '').split(',')[0].split(':')[0].trim().toLowerCase()
}

export function isPartnerPortalHost(hostHeader: string | null | undefined) {
  return normalizeRequestHost(hostHeader) === PARTNER_PORTAL_HOST
}

export function isBanpanSoftwareHost(hostHeader: string | null | undefined) {
  const host = normalizeRequestHost(hostHeader)
  return host === 'banpansoftware.com' || host.endsWith('.banpansoftware.com')
}

export function isDeveloperPortalPath(pathname: string) {
  return pathname === '/developer' || pathname.startsWith('/developer/') || pathname === '/publish' || pathname.startsWith('/publish/')
}
