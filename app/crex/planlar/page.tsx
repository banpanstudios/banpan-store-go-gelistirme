import type { Metadata } from 'next'
import { and, desc, eq, gt, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { crexLedger, crexPlans, crexSubscriptions, userContactDetails } from '@/lib/db/schema'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { CrexOfficialPlans } from '@/components/crex-official-plans'

export const metadata: Metadata = {
  title: 'Resmî Crex Planları | BANPAN Store Go',
  description: 'Crex ile resmî planlarını seç; süre, sohbet, sunucu ve veri tabanı limitlerini karşılaştır.',
}

export default async function CrexPlansPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')

  const [contactRows, plans, walletRows, subscriptions] = await Promise.all([
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
    db.select({ id: crexPlans.id, name: crexPlans.name, description: crexPlans.description, price: crexPlans.price, durationDays: crexPlans.durationDays, conversationLimit: crexPlans.conversationLimit, databaseMb: crexPlans.databaseMb, serverMb: crexPlans.serverMb }).from(crexPlans).where(and(eq(crexPlans.adminManaged, true), eq(crexPlans.status, 'approved'))).orderBy(desc(crexPlans.createdAt)),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ planId: crexSubscriptions.planId }).from(crexSubscriptions).where(and(eq(crexSubscriptions.userId, session.user.id), gt(crexSubscriptions.expiresAt, new Date()))),
  ])

  if (!isCrexAccountComplete(contactRows[0] ?? null)) redirect('/crex')

  return <CrexOfficialPlans plans={plans} balance={Number(walletRows[0]?.balance ?? 0)} activePlanIds={subscriptions.map((subscription) => subscription.planId)} />
}
