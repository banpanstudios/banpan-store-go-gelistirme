import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, crexEntitlements, crexFonts, crexLedger, crexPlans, crexSubscriptionMembers, crexSubscriptions, user, userContactDetails } from '@/lib/db/schema'
import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CrexShop } from '@/components/crex-shop'
import { CrexPlanStore } from '@/components/crex-plan-store'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { CrexAccountEnrollment } from '@/components/crex-account-enrollment'

export default async function CrexPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')
  const [products, entitlements, wallet, storeSettings, contactRows, plans, ownPlans, ownerSubscriptions, memberSubscriptions] = await Promise.all([
    db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, name: crexFonts.name, description: crexFonts.description, productType: crexFonts.productType, previewUrl: crexFonts.previewUrl, price: crexFonts.price }).from(crexFonts).where(eq(crexFonts.status, 'approved')).orderBy(desc(crexFonts.createdAt)),
    db.select({ itemId: crexEntitlements.itemId }).from(crexEntitlements).where(eq(crexEntitlements.userId, session.user.id)),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ crexCardEnabled: adminSettings.crexCardEnabled, crexAdsEnabled: adminSettings.crexAdsEnabled }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
    db.select({ id: crexPlans.id, ownerId: crexPlans.ownerId, ownerName: user.name, name: crexPlans.name, description: crexPlans.description, price: crexPlans.price, durationDays: crexPlans.durationDays, conversationLimit: crexPlans.conversationLimit, databaseMb: crexPlans.databaseMb, serverMb: crexPlans.serverMb, familySharingEnabled: crexPlans.familySharingEnabled, familyMemberLimit: crexPlans.familyMemberLimit }).from(crexPlans).innerJoin(user, eq(user.id, crexPlans.ownerId)).where(eq(crexPlans.status, 'approved')).orderBy(desc(crexPlans.createdAt)),
    db.select({ id: crexPlans.id, name: crexPlans.name, status: crexPlans.status, rejectionReason: crexPlans.rejectionReason }).from(crexPlans).where(eq(crexPlans.ownerId, session.user.id)).orderBy(desc(crexPlans.createdAt)),
    db.select({ id: crexSubscriptions.id, planName: crexSubscriptions.planName, expiresAt: crexSubscriptions.expiresAt, conversationLimit: crexSubscriptions.conversationLimit, databaseMb: crexSubscriptions.databaseMb, serverMb: crexSubscriptions.serverMb, familySharingEnabled: crexSubscriptions.familySharingEnabled, familyMemberLimit: crexSubscriptions.familyMemberLimit }).from(crexSubscriptions).where(and(eq(crexSubscriptions.userId, session.user.id), gt(crexSubscriptions.expiresAt, new Date()))).orderBy(desc(crexSubscriptions.expiresAt)),
    db.select({ id: crexSubscriptions.id, planName: crexSubscriptions.planName, expiresAt: crexSubscriptions.expiresAt, conversationLimit: crexSubscriptions.conversationLimit, databaseMb: crexSubscriptions.databaseMb, serverMb: crexSubscriptions.serverMb, familySharingEnabled: crexSubscriptions.familySharingEnabled, familyMemberLimit: crexSubscriptions.familyMemberLimit }).from(crexSubscriptionMembers).innerJoin(crexSubscriptions, eq(crexSubscriptions.id, crexSubscriptionMembers.subscriptionId)).where(and(eq(crexSubscriptionMembers.userId, session.user.id), gt(crexSubscriptions.expiresAt, new Date()))).orderBy(desc(crexSubscriptions.expiresAt)),
  ])
  const contactDetails = contactRows[0] ?? null
  if (!isCrexAccountComplete(contactDetails)) return <main className="min-h-screen bg-[#0c0e12] px-5 py-8 text-white"><div className="mx-auto max-w-4xl"><header><p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · CREX</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Puan kazanmak ve harcama yapabilmek için hesabınızın kurulumunu tamamlayın.</h1><p className="mt-2 text-sm leading-6 text-zinc-400">Puan bakiyesi, alışveriş ve ürün gönderimi için hesabını tamamla.</p></header><CrexAccountEnrollment contactDetails={contactDetails} /></div></main>
  const familyRows = ownerSubscriptions.length > 0
    ? await db.select({ subscriptionId: crexSubscriptionMembers.subscriptionId, userId: user.id, name: user.name, email: user.email }).from(crexSubscriptionMembers).innerJoin(user, eq(user.id, crexSubscriptionMembers.userId)).where(inArray(crexSubscriptionMembers.subscriptionId, ownerSubscriptions.map((subscription) => subscription.id)))
    : []
  const subscriptions = [
    ...ownerSubscriptions.map((subscription) => ({ ...subscription, isOwner: true, members: familyRows.filter((member) => member.subscriptionId === subscription.id).map(({ userId, name, email }) => ({ id: userId, name, email })) })),
    ...memberSubscriptions.map((subscription) => ({ ...subscription, isOwner: false, members: [] as { id: string; name: string; email: string }[] })),
  ]
  return <><CrexShop products={products} ownedProductIds={entitlements.map((item) => item.itemId)} balance={Number(wallet[0]?.balance ?? 0)} userId={session.user.id} cardEnabled={storeSettings[0]?.crexCardEnabled ?? true} adsEnabled={storeSettings[0]?.crexAdsEnabled ?? true} /><div className="min-h-screen bg-[#0c0e12] px-5 pb-12 text-white sm:px-8"><div className="mx-auto max-w-7xl"><CrexPlanStore plans={plans} ownPlans={ownPlans} subscriptions={subscriptions} userId={session.user.id} /></div></div></>
}
