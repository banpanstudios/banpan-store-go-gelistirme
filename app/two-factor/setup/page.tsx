import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { RequiredTwoFactorSetup } from '@/components/required-two-factor-setup'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

function safeReturnTo(value?: string) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/two-factor') ? value : '/'
}

export default async function TwoFactorSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  const { next } = await searchParams
  if (session.user.twoFactorEnabled) redirect(safeReturnTo(next))

  return <RequiredTwoFactorSetup returnTo={safeReturnTo(next)} />
}
