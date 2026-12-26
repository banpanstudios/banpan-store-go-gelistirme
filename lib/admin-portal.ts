export const DEFAULT_ADMIN_PORTAL_URL = 'https://live.go.store.banpansoftware.com/admin/login'
export const DEFAULT_ADMIN_HOME_URL = 'https://store.go.banpansoftware.com/admin'
export const ADMIN_PORTAL_REDIRECT_SECONDS = 15
export const ADMIN_LOGIN_HANDOFF_SECONDS = 5
export const ADMIN_PORTAL_REDIRECT_STEPS = [
  'live.banpansoftware.com',
  'kontrol ediliyor',
  'yönlendirme başlatıldı',
] as const

function isHttpsUrl(value: string) {
  try {
    return new URL(value).protocol === 'https:'
  } catch {
    return false
  }
}

export function resolveAdminPortalUrl(value: string | null | undefined) {
  const trimmed = value?.trim() ?? ''
  return trimmed && isHttpsUrl(trimmed) && trimmed.length <= 300 ? trimmed : DEFAULT_ADMIN_PORTAL_URL
}

export function buildAdminPortalRedirect(portalUrl: string, returnTo: string) {
  const target = new URL(resolveAdminPortalUrl(portalUrl))
  target.searchParams.set('returnTo', returnTo)
  return target.toString()
}

function isAllowedAdminReturnHost(hostname: string) {
  const host = hostname.toLowerCase()
  return host === 'banpansoftware.com' || host.endsWith('.banpansoftware.com') || host === 'localhost' || host === '127.0.0.1'
}

export function resolveAdminReturnUrl(raw: string | null | undefined, fallback = '/admin') {
  const value = raw?.trim() ?? ''
  if (!value) return fallback
  if (value.startsWith('/') && !value.startsWith('//')) return value.startsWith('/admin') ? value : fallback
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return fallback
    if (!isAllowedAdminReturnHost(url.hostname)) return fallback
    if (!url.pathname.startsWith('/admin')) return fallback
    return url.toString()
  } catch {
    return fallback
  }
}

export function resolveAdminHandoffUrl(raw: string | null | undefined) {
  const resolved = resolveAdminReturnUrl(raw, DEFAULT_ADMIN_HOME_URL)
  return resolved.startsWith('/') ? DEFAULT_ADMIN_HOME_URL : resolved
}

export function adminCookieDomain(hostHeader: string | null | undefined) {
  const hostname = (hostHeader ?? '').split(':')[0].toLowerCase()
  return hostname.endsWith('.banpansoftware.com') ? '.banpansoftware.com' : undefined
}
