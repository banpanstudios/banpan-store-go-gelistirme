'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { crexLedger, crexPlans, crexSubscriptionMembers, crexSubscriptions, storeNotifications, user, userContactDetails } from '@/lib/db/schema'
import { requireActiveUser, requireCrexAccountFor } from '@/lib/crex-server'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { and, count, eq, gt, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

export async function submitCrexPlan(formData: FormData) {
  const ownerId = await requireActiveUser()
  await requireCrexAccountFor(ownerId)
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.emailVerified) throw new Error('Plan göndermek için doğrulanmış e-posta hesabı gerekiyor.')

  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const price = Number(formData.get('price'))
  const conversationLimit = Number(formData.get('conversationLimit'))
  const databaseMb = Number(formData.get('databaseMb'))
  const serverMb = Number(formData.get('serverMb'))
  const familySharingEnabled = formData.get('familySharingEnabled') === 'on'
  const familyMemberLimit = familySharingEnabled ? Number(formData.get('familyMemberLimit')) : 0
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 1000) throw new Error('Plan adı 2–80, açıklaması 10–1000 karakter olmalı.')
  if (!Number.isSafeInteger(price) || price < 1 || price > 1_000_000) throw new Error('Haftalık fiyat 1 ile 1.000.000 Crex arasında tam sayı olmalı.')
  if (!Number.isSafeInteger(conversationLimit) || conversationLimit < 0 || conversationLimit > 10_000) throw new Error('Sohbet limiti 0 ile 10.000 arasında olmalı.')
  if (![databaseMb, serverMb].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000)) throw new Error('Veri tabanı ve sunucu limitleri 0 ile 1.000.000 MB arasında olmalı.')
  if (familySharingEnabled && (!Number.isSafeInteger(familyMemberLimit) || familyMemberLimit < 1 || familyMemberLimit > 20)) throw new Error('Aile planı 1 ile 20 ek üye arasında olmalı.')

  await db.insert(crexPlans).values({ id: crypto.randomUUID(), ownerId, name, description, price, durationDays: 7, conversationLimit, databaseMb, serverMb, familySharingEnabled, familyMemberLimit, status: 'pending' })
  revalidatePath('/crex')
  revalidatePath('/admin')
}

export async function buyCrexPlan(planId: string) {
  const userId = await requireActiveUser()
  await requireCrexAccountFor(userId)
  if (!planId || planId.length > 100) throw new Error('Plan seçimi geçersiz.')

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [plan] = await tx.select().from(crexPlans).where(and(eq(crexPlans.id, planId), eq(crexPlans.status, 'approved'))).limit(1)
    if (!plan) throw new Error('Bu plan mağazada mevcut değil.')
    if (!plan.adminManaged && plan.ownerId === userId) throw new Error('Kendi planını satın alamazsın.')
    if (!plan.adminManaged) {
      const [seller] = await tx.select({ id: user.id, isSuspended: user.isSuspended, isClosed: user.isClosed, banned: user.banned }).from(user).where(eq(user.id, plan.ownerId)).limit(1)
      if (!seller || seller.isSuspended || seller.isClosed || seller.banned) throw new Error('Plan yayıncısının hesabı şu anda satış yapamıyor.')
      const [sellerContact] = await tx.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, plan.ownerId)).limit(1)
      if (!isCrexAccountComplete(sellerContact)) throw new Error('Plan yayıncısı Crex hesabını henüz etkinleştirmedi.')
    }
    const [active] = await tx.select({ id: crexSubscriptions.id }).from(crexSubscriptions).where(and(eq(crexSubscriptions.userId, userId), eq(crexSubscriptions.planId, plan.id), gt(crexSubscriptions.expiresAt, new Date()))).limit(1)
    if (active) throw new Error('Bu plan hesabında zaten etkin.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const balance = Number(wallet?.balance ?? 0)
    if (balance < plan.price) throw new Error(`Bu ${plan.durationDays} günlük plan ${plan.price} Crex. Bakiyen yetersiz.`)
    const subscriptionId = crypto.randomUUID()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + plan.durationDays * 24 * 60 * 60 * 1000)
    await tx.insert(crexSubscriptions).values({ id: subscriptionId, userId, planId: plan.id, planName: plan.name, price: plan.price, conversationLimit: plan.conversationLimit, databaseMb: plan.databaseMb, serverMb: plan.serverMb, familySharingEnabled: plan.familySharingEnabled, familyMemberLimit: plan.familyMemberLimit, startsAt: now, expiresAt })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -plan.price, reason: 'plan_purchase', referenceId: subscriptionId })
    if (!plan.adminManaged) {
      await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId: plan.ownerId, amount: plan.price, reason: 'plan_sale', referenceId: subscriptionId })
      await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: plan.ownerId, senderId: 'crex-plan-store', kind: 'notice', title: 'Crex planın satın alındı', body: `${plan.name} planı ${plan.price} Crex karşılığında satın alındı.` })
    }
    return { balance: balance - plan.price, expiresAt }
  })
  revalidatePath('/crex')
  revalidatePath('/crex/hesap')
  revalidatePath('/crex/planlar')
  return result
}

export async function addCrexPlanMember(subscriptionId: string, emailInput: string) {
  const ownerId = await requireActiveUser()
  const email = emailInput.trim().toLowerCase()
  if (!subscriptionId || subscriptionId.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Üyenin e-posta adresi geçersiz.')
  const [member] = await db.select({ id: user.id, isSuspended: user.isSuspended, isClosed: user.isClosed, banned: user.banned }).from(user).where(eq(user.email, email)).limit(1)
  if (!member || member.isSuspended || member.isClosed || member.banned) throw new Error('Etkin bir kullanıcı bu e-posta ile bulunamadı.')
  if (member.id === ownerId) throw new Error('Kendi hesabını aile üyesi olarak ekleyemezsin.')

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${subscriptionId}))`)
    const [subscription] = await tx.select().from(crexSubscriptions).where(and(eq(crexSubscriptions.id, subscriptionId), eq(crexSubscriptions.userId, ownerId), gt(crexSubscriptions.expiresAt, new Date()))).limit(1)
    if (!subscription) throw new Error('Etkin plan bulunamadı veya bu plan sana ait değil.')
    if (!subscription.familySharingEnabled || subscription.familyMemberLimit < 1) throw new Error('Bu planda aile paylaşımı açık değil.')
    const [existing] = await tx.select({ id: crexSubscriptionMembers.id }).from(crexSubscriptionMembers).where(and(eq(crexSubscriptionMembers.subscriptionId, subscriptionId), eq(crexSubscriptionMembers.userId, member.id))).limit(1)
    if (existing) throw new Error('Bu kullanıcı zaten aile planında.')
    const [memberCount] = await tx.select({ value: count() }).from(crexSubscriptionMembers).where(eq(crexSubscriptionMembers.subscriptionId, subscriptionId))
    if (Number(memberCount?.value ?? 0) >= subscription.familyMemberLimit) throw new Error('Aile planındaki üye kontenjanı dolu.')
    await tx.insert(crexSubscriptionMembers).values({ id: crypto.randomUUID(), subscriptionId, userId: member.id })
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: member.id, senderId: 'crex-plan-store', kind: 'notice', title: 'Aile planına eklendin', body: `${subscription.planName} plan sahibi seni aile üyesi olarak ekledi. Plan erişimi ${subscription.expiresAt.toLocaleDateString('tr-TR')} tarihinde sona erer.` })
  })
  revalidatePath('/crex')
}

export async function removeCrexPlanMember(subscriptionId: string, memberId: string) {
  const ownerId = await requireActiveUser()
  if (!subscriptionId || !memberId || subscriptionId.length > 100 || memberId.length > 100) throw new Error('Üyelik seçimi geçersiz.')
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${subscriptionId}))`)
    const [subscription] = await tx.select({ id: crexSubscriptions.id, familySharingEnabled: crexSubscriptions.familySharingEnabled }).from(crexSubscriptions).where(and(eq(crexSubscriptions.id, subscriptionId), eq(crexSubscriptions.userId, ownerId), gt(crexSubscriptions.expiresAt, new Date()))).limit(1)
    if (!subscription?.familySharingEnabled) throw new Error('Etkin aile planı bulunamadı veya bu plan sana ait değil.')
    const removed = await tx.delete(crexSubscriptionMembers).where(and(eq(crexSubscriptionMembers.subscriptionId, subscriptionId), eq(crexSubscriptionMembers.userId, memberId))).returning({ id: crexSubscriptionMembers.id })
    if (!removed.length) throw new Error('Aile üyesi bulunamadı.')
  })
  revalidatePath('/crex')
}
