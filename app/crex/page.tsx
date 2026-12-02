import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, crexFonts, crexLedger } from '@/lib/db/schema'
import { desc, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CrexShop } from '@/components/crex-shop'
import { isAccountRestricted } from '@/lib/account-access'

export default async function CrexPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')
  const [fonts, wallet, storeSettings] = await Promise.all([
    db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, name: crexFonts.name, description: crexFonts.description, fileUrl: crexFonts.fileUrl, price: crexFonts.price }).from(crexFonts).where(eq(crexFonts.status, 'approved')).orderBy(desc(crexFonts.createdAt)),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ crexCardEnabled: adminSettings.crexCardEnabled, crexAdsEnabled: adminSettings.crexAdsEnabled }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
  ])
  return <CrexShop fonts={fonts} balance={Number(wallet[0]?.balance ?? 0)} userId={session.user.id} cardEnabled={storeSettings[0]?.crexCardEnabled ?? true} adsEnabled={storeSettings[0]?.crexAdsEnabled ?? true} />
}
