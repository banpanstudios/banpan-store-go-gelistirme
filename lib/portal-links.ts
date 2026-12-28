import { headers } from 'next/headers'
import { isPartnerPortalHost, STORE_PORTAL_ORIGIN } from '@/lib/developer-portal'

async function getRequestHostname() {
  const requestHeaders = await headers()
  return requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host')
}

export async function isPartnerPortalRequest() {
  return isPartnerPortalHost(await getRequestHostname())
}

export async function getStoreHomeHref() {
  return (await isPartnerPortalRequest()) ? STORE_PORTAL_ORIGIN : '/'
}

export async function getStoreSignInHref() {
  return (await isPartnerPortalRequest()) ? `${STORE_PORTAL_ORIGIN}/sign-in` : '/sign-in'
}
