'use server'

import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storeNotifications } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

export async function markNotificationRead(notificationId: string) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user || await isAccountRestricted(session.user.id)) throw new Error('Oturum veya hesap durumu geçersiz.')
  await db.update(storeNotifications).set({ readAt: new Date() }).where(and(eq(storeNotifications.id, notificationId), eq(storeNotifications.userId, session.user.id)))
  revalidatePath('/')
}
