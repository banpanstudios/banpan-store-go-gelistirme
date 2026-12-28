import { auth } from '@/lib/auth'
import { TwoFactorChallenge } from '@/components/two-factor-challenge'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

function safeReturnTo(value?: string) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/two-factor') ? value : '/'
}

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  const requestHeaders = await headers()
  const session = await auth.api.getSession({ headers: requestHeaders })
  if (session?.user) redirect(safeReturnTo(next))

  const pending = await auth.api.patternPending({ headers: requestHeaders })
  if (!pending.pending) redirect('/sign-in')

  return (
    <TwoFactorChallenge
      returnTo={safeReturnTo(next)}
      patternEnabled={pending.patternEnabled}
      totpEnabled={pending.totpEnabled}
    />
  )
}
