import { ADMIN_LOGIN_HANDOFF_SECONDS, resolveAdminHandoffUrl } from '@/lib/admin-portal'
import { AdminPortalRedirect } from '@/components/admin-portal-redirect'

export const dynamic = 'force-dynamic'

export default async function AdminLoginCompletePage({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const params = await searchParams
  const target = resolveAdminHandoffUrl(params.returnTo)
  return <AdminPortalRedirect target={target} durationSeconds={ADMIN_LOGIN_HANDOFF_SECONDS} />
}
