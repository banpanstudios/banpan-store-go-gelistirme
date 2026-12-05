import { getAccountModerationData } from '@/app/actions/admin'
import { AdminAccountStatus } from '@/components/admin-account-status'

export default async function AdminAccountsPage() {
  const data = await getAccountModerationData()
  return <AdminAccountStatus accounts={data.accounts} events={data.events} />
}
