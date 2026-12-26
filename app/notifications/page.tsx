import type { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storeNotifications } from '@/lib/db/schema'
import { StoreNoticesPage } from '@/components/store-notices-page'
import { and, desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Mağaza bildirimleri | BANPAN Store Go', description: 'Mağaza bildirim paneli | Burayı düzenli kontrol etmenizi öneririz.' }

export default async function NotificationsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/sign-in?error=restricted')
  const notices = await db.select({ id: storeNotifications.id, kind: storeNotifications.kind, title: storeNotifications.title, body: storeNotifications.body, createdAt: storeNotifications.createdAt })
    .from(storeNotifications)
    .where(and(eq(storeNotifications.userId, session.user.id), eq(storeNotifications.senderId, 'storego-admin')))
    .orderBy(desc(storeNotifications.createdAt))
    .limit(100)
  return <StoreNoticesPage notices={notices} />
}
