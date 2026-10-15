import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { desc, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { StoreDashboard } from '@/components/store-dashboard'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const ownedApps = await db.select({ id: apps.id, name: apps.name, category: apps.category, description: apps.description, status: apps.status, packageUrl: apps.packageUrl }).from(apps).where(eq(apps.userId, session.user.id)).orderBy(desc(apps.createdAt))
  const publishedApps = await db.select({ id: apps.id, name: apps.name, category: apps.category, description: apps.description, packageUrl: apps.packageUrl }).from(apps).where(eq(apps.status, 'published')).orderBy(desc(apps.createdAt))
  return <StoreDashboard user={{ name: session.user.name, email: session.user.email }} apps={ownedApps} publishedApps={publishedApps} />
}
