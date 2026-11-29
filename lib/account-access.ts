import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export async function isAccountRestricted(userId: string) {
  const [account] = await db.select({ isSuspended: user.isSuspended, isClosed: user.isClosed, banned: user.banned }).from(user).where(eq(user.id, userId)).limit(1)
  return !account || account.isSuspended || account.isClosed || account.banned
}
