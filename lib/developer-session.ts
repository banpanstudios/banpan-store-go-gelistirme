import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { getStoreHomeHref } from '@/lib/portal-links'

export async function requireDeveloperSession(nextPath: string) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/developer/login')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  if (!session.user.twoFactorEnabled) redirect(`/two-factor/setup?next=${encodeURIComponent(nextPath)}`)
  const storeHomeHref = await getStoreHomeHref()
  return { user: session.user, storeHomeHref }
}
