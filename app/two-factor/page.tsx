import { TwoFactorChallenge } from '@/components/two-factor-challenge'

function safeReturnTo(value?: string) {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/two-factor') ? value : '/'
}

export default async function TwoFactorPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams
  return <TwoFactorChallenge returnTo={safeReturnTo(next)} />
}
