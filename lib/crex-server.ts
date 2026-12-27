import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, userContactDetails } from '@/lib/db/schema'
import { CREX_PER_AD_HOUR, createCrexAccountNumber, isCrexAccountComplete } from '@/lib/crex-account'
import { isAccountRestricted } from '@/lib/account-access'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'

export async function requireActiveUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açmanız gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap kısıtlı olduğu için bu işlem yapılamıyor.')
  return session.user.id
}

export async function requireCrexAccountFor(userId: string) {
  const [details] = await db.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, userId)).limit(1)
  if (!isCrexAccountComplete(details)) throw new Error('Bu işlem için telefon, ülke, şehir/bölge ve adres bölgesi bilgileriyle Crex hesabı açmalısın.')
  return details
}

export async function ensureCrexAccountNumber(userId: string) {
  const [row] = await db.select({ accountNumber: userContactDetails.accountNumber }).from(userContactDetails).where(eq(userContactDetails.userId, userId)).limit(1)
  if (row?.accountNumber) return row.accountNumber
  const accountNumber = createCrexAccountNumber()
  await db.update(userContactDetails).set({ accountNumber }).where(eq(userContactDetails.userId, userId))
  return accountNumber
}

export async function getCrexAdHourRate() {
  const [settings] = await db.select({ adHourPrice: adminSettings.adHourPrice }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  const rate = Number(settings?.adHourPrice ?? CREX_PER_AD_HOUR)
  return Number.isSafeInteger(rate) && rate > 0 ? rate : CREX_PER_AD_HOUR
}
