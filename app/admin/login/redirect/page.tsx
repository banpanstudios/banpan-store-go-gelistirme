import { headers } from 'next/headers'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { adminSettings } from '@/lib/db/schema'
import { ADMIN_PORTAL_REDIRECT_SECONDS, buildAdminPortalRedirect, DEFAULT_ADMIN_HOME_URL, DEFAULT_ADMIN_PORTAL_URL } from '@/lib/admin-portal'
import { AdminPortalRedirect } from '@/components/admin-portal-redirect'

export const dynamic = 'force-dynamic'

export default async function AdminLoginRedirectPage() {
  let portalUrl = DEFAULT_ADMIN_PORTAL_URL
  try {
    const [row] = await db.select({ adminPortalUrl: adminSettings.adminPortalUrl }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
    if (row?.adminPortalUrl) portalUrl = row.adminPortalUrl
  } catch {
    portalUrl = DEFAULT_ADMIN_PORTAL_URL
  }
  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? ''
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1')
  const protocol = requestHeaders.get('x-forwarded-proto') ?? (isLocal ? 'http' : 'https')
  const returnTo = host.toLowerCase().endsWith('banpansoftware.com') || !host ? DEFAULT_ADMIN_HOME_URL : `${protocol}://${host}/admin`
  const target = buildAdminPortalRedirect(portalUrl, returnTo)
  return <AdminPortalRedirect target={target} durationSeconds={ADMIN_PORTAL_REDIRECT_SECONDS} showReturnLink />
}
