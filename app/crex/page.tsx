import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, crexEntitlements, crexFonts, crexLedger, userContactDetails } from '@/lib/db/schema'
import { desc, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CrexShop } from '@/components/crex-shop'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { CrexAccountEnrollment } from '@/components/crex-account-enrollment'

export default async function CrexPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')
  const [products, entitlements, wallet, storeSettings, contactRows] = await Promise.all([
    db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, name: crexFonts.name, description: crexFonts.description, productType: crexFonts.productType, previewUrl: crexFonts.previewUrl, price: crexFonts.price }).from(crexFonts).where(eq(crexFonts.status, 'approved')).orderBy(desc(crexFonts.createdAt)),
    db.select({ itemId: crexEntitlements.itemId }).from(crexEntitlements).where(eq(crexEntitlements.userId, session.user.id)),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ crexCardEnabled: adminSettings.crexCardEnabled, crexAdsEnabled: adminSettings.crexAdsEnabled }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
  ])
  const contactDetails = contactRows[0] ?? null
  if (!isCrexAccountComplete(contactDetails)) return <main className="min-h-screen bg-[#0c0e12] px-5 py-8 text-white"><div className="mx-auto max-w-4xl"><header><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · CREX</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Puan kazanmak ve harcama yapabilmek için hesabınızın kurulumunu tamamlayın.</h1><p className="mt-2 text-sm leading-6 text-zinc-400">Puan bakiyesi, alışveriş ve ürün gönderimi için hesabını tamamla.</p></header><CrexAccountEnrollment contactDetails={contactDetails} /></div></main>
  return <CrexShop products={products} ownedProductIds={entitlements.map((item) => item.itemId)} balance={Number(wallet[0]?.balance ?? 0)} userId={session.user.id} cardEnabled={storeSettings[0]?.crexCardEnabled ?? true} adsEnabled={storeSettings[0]?.crexAdsEnabled ?? true} />
}
