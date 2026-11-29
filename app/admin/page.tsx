import { getAdminData } from '@/app/actions/admin'
import { AdminConsole } from '@/components/admin-console'

export default async function AdminPage() {
  const data = await getAdminData()
  return <AdminConsole data={data} />
}
