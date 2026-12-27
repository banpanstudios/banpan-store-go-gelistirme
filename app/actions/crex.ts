'use server'

import { randomInt } from 'node:crypto'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, crexCards, crexEntitlements, crexFonts, crexLedger, crexPurchases, crexTransfers, publishRequests, user, userContactDetails } from '@/lib/db/schema'
import { and, desc, eq, isNull, lte, ne, or, sql } from 'drizzle-orm'
import { CREX_MAX_ACTIVE_CARDS, createCrexAccountNumber, hasValidCrexContactDetails, isCrexAccountComplete, normalizeCrexAccountNumber } from '@/lib/crex-account'
import { requireActiveUser, requireCrexAccountFor } from '@/lib/crex-server'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

async function requireUser() {
  return requireActiveUser()
}

async function balanceFor(userId: string) {
  const [row] = await db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
  return Number(row?.balance ?? 0)
}

async function requireCrexAccount(userId: string) {
  return requireCrexAccountFor(userId)
}

function generateCrexCardNumber() {
  let digits = '541275'
  for (let index = 0; index < 10; index += 1) digits += randomInt(0, 10).toString()
  return digits
}

export async function registerCrexAccount(formData: FormData) {
  const userId = await requireUser()
  const phone = String(formData.get('phone') ?? '').trim()
  const addressLine = String(formData.get('addressLine') ?? '').trim()
  const city = String(formData.get('city') ?? '').trim()
  const country = String(formData.get('country') ?? '').trim()
  if (!hasValidCrexContactDetails({ phone, addressLine, city, country })) throw new Error('Telefon, ülke, şehir/bölge ve adres bölgesi bilgilerini doğru biçimde gir.')
  const updatedAt = new Date()
  const [existing] = await db.select({ accountNumber: userContactDetails.accountNumber }).from(userContactDetails).where(eq(userContactDetails.userId, userId)).limit(1)
  const accountNumber = existing?.accountNumber ?? createCrexAccountNumber()
  await db.insert(userContactDetails).values({ userId, phone, addressLine, city, country, crexAccountEnabled: true, accountNumber, updatedAt }).onConflictDoUpdate({ target: userContactDetails.userId, set: { phone, addressLine, city, country, crexAccountEnabled: true, accountNumber, updatedAt } })
  revalidatePath('/')
  revalidatePath('/crex')
  revalidatePath('/crex/hesap')
}

export async function claimDailyCrex() {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [lastClaim] = await tx.select({ createdAt: crexLedger.createdAt }).from(crexLedger).where(and(eq(crexLedger.userId, userId), eq(crexLedger.reason, 'daily_claim'))).orderBy(desc(crexLedger.createdAt)).limit(1)
    const now = new Date()
    const availableAt = lastClaim ? new Date(lastClaim.createdAt.getTime() + 12 * 60 * 60 * 1000) : now
    if (availableAt > now) return { claimed: false as const, availableAt: availableAt.toISOString() }
    const amount = randomInt(3, 101)
    const referenceId = crypto.randomUUID()
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount, reason: 'daily_claim', referenceId })
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { claimed: true as const, amount, balance: Number(wallet?.balance ?? 0), availableAt: new Date(now.getTime() + 12 * 60 * 60 * 1000).toISOString() }
  })
  revalidatePath('/')
  return result
}

export async function getCrexBalance() {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  return balanceFor(userId)
}

export async function buyAppWithCrex(appId: string) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [app] = await tx.select({ id: apps.id, ownerId: apps.userId, answers: publishRequests.answers }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(and(eq(apps.id, appId), eq(apps.status, 'published'), or(isNull(apps.storeHiddenUntil), lte(apps.storeHiddenUntil, new Date())))).limit(1)
    if (!app) throw new Error('Uygulama mağazada bulunamadı.')
    if (app.ownerId === userId) throw new Error('Kendi uygulamanı satın alamazsın.')
    const alreadyOwned = await tx.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, userId), eq(crexPurchases.appId, appId))).limit(1)
    if (alreadyOwned.length) throw new Error('Bu uygulama zaten hesabında mevcut.')
    const answers = (app.answers ?? {}) as Record<string, unknown>
    const price = Number(answers.crexPrice ?? 0)
    if (!Number.isSafeInteger(price) || price <= 0) throw new Error('Uygulama Crex ile satışa açık değil.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const currentBalance = Number(wallet?.balance ?? 0)
    if (currentBalance < price) throw new Error(`Bu uygulama ${price} Crex. Bakiyende ${currentBalance} Crex var; ${price - currentBalance} Crex daha kazanıp tekrar deneyebilirsin.`)
    const purchaseId = crypto.randomUUID()
    await tx.insert(crexPurchases).values({ id: purchaseId, userId, appId, price })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -price, reason: 'app_purchase', referenceId: purchaseId })
    await tx.insert(crexEntitlements).values({ id: crypto.randomUUID(), userId, itemType: 'app', itemId: appId })
    const [settings] = await tx.select({ purchaseReward: adminSettings.purchaseReward }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
    const purchaseReward = Math.max(0, settings?.purchaseReward ?? 4)
    if (purchaseReward > 0) await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: purchaseReward, reason: 'purchase_reward', referenceId: purchaseId })
    const [updatedWallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { success: true, balance: Number(updatedWallet?.balance ?? 0), purchaseReward }
  }).then((result) => {
    revalidatePath('/')
    revalidatePath(`/apps/${appId}`)
    return result
  })
}

export async function buyCrexProduct(productId: string) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [product] = await tx.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, price: crexFonts.price, productType: crexFonts.productType }).from(crexFonts).where(and(eq(crexFonts.id, productId), eq(crexFonts.status, 'approved'))).limit(1)
    if (!product) throw new Error('Ürün mağazada bulunamadı.')
    if (product.ownerId === userId) throw new Error('Kendi ürününü satın alamazsın.')
    const [sellerContact] = await tx.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, product.ownerId)).limit(1)
    if (!isCrexAccountComplete(sellerContact)) throw new Error('Satıcı Crex hesabını henüz açmadığı için bu ürünü satın alamazsın.')
    const [owned] = await tx.select({ id: crexEntitlements.id }).from(crexEntitlements).where(and(eq(crexEntitlements.userId, userId), eq(crexEntitlements.itemType, product.productType), eq(crexEntitlements.itemId, productId))).limit(1)
    if (owned) throw new Error('Bu ürün zaten hesabında mevcut.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    if (Number(wallet?.balance ?? 0) < product.price) throw new Error(`Bu ürün ${product.price} Crex. Bakiyen yetersiz; Crex kazanıp tekrar deneyebilirsin.`)
    const entitlementId = crypto.randomUUID()
    await tx.insert(crexEntitlements).values({ id: entitlementId, userId, itemType: product.productType, itemId: productId })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -product.price, reason: `${product.productType}_purchase`, referenceId: entitlementId })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId: product.ownerId, amount: product.price, reason: 'product_sale', referenceId: entitlementId })
    const [updatedWallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { balance: Number(updatedWallet?.balance ?? 0) }
  })
  revalidatePath('/crex')
  return result
}

function safeOwnerSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '')
}

function validateBlobUrl(value: string, expectedPrefix: string, extensionPattern: RegExp) {
  let parsed: URL
  try { parsed = new URL(value) } catch { throw new Error('Dosya adresi geçersiz.') }
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.public.blob.vercel-storage.com') || !parsed.pathname.startsWith(expectedPrefix) || !extensionPattern.test(parsed.pathname)) {
    throw new Error('Dosya bu hesaba ait değil veya dosya biçimi desteklenmiyor.')
  }
  return parsed.href
}

export async function submitCrexProduct(formData: FormData) {
  const ownerId = await requireUser()
  await requireCrexAccount(ownerId)
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.emailVerified) throw new Error('Ürün göndermek için doğrulanmış e-posta hesabı gerekiyor.')
  const productType = String(formData.get('productType') ?? '')
  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const fileUrl = String(formData.get('fileUrl') ?? '').trim()
  const previewInput = String(formData.get('previewUrl') ?? '').trim()
  const price = Number(formData.get('price'))
  if (productType !== 'font' && productType !== 'image') throw new Error('Ürün türü geçersiz.')
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 1000 || !Number.isSafeInteger(price) || price < 1 || price > 100000) throw new Error('Ürün bilgileri geçersiz.')
  const ownerSegment = safeOwnerSegment(ownerId)
  const extensionPattern = productType === 'font' ? /\.(otf|ttf|woff2?)$/i : /\.(jpe?g|png|webp)$/i
  const safeFileUrl = validateBlobUrl(fileUrl, `/crex/${ownerSegment}/${productType}/`, extensionPattern)
  const previewUrl = previewInput ? validateBlobUrl(previewInput, `/crex/${ownerSegment}/preview/`, /\.(jpe?g|png|webp)$/i) : null
  await db.insert(crexFonts).values({ id: crypto.randomUUID(), ownerId, name, description, fileUrl: safeFileUrl, productType, previewUrl, price, status: 'pending' })
  revalidatePath('/crex')
  revalidatePath('/admin')
}

export async function createCrexCard(formData: FormData) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const [settings] = await db.select({ crexCardEnabled: adminSettings.crexCardEnabled }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  if (settings?.crexCardEnabled === false) throw new Error('Sanal Crex kartları şu anda yönetici tarafından kapalı.')
  const label = String(formData.get('label') ?? '').trim()
  if (label.length < 2 || label.length > 30) throw new Error('Kart adı 2–30 karakter arasında olmalı.')
  const activeCards = await db.select({ id: crexCards.id }).from(crexCards).where(and(eq(crexCards.userId, userId), ne(crexCards.status, 'closed')))
  if (activeCards.length >= CREX_MAX_ACTIVE_CARDS) throw new Error(`En fazla ${CREX_MAX_ACTIVE_CARDS} etkin sanal kart oluşturabilirsin.`)
  const now = new Date()
  const number = generateCrexCardNumber()
  const cardId = crypto.randomUUID()
  await db.insert(crexCards).values({ id: cardId, userId, label, number, last4: number.slice(-4), expiryMonth: now.getMonth() + 1, expiryYear: now.getFullYear() + 3, balance: 0, status: 'active', createdAt: now, updatedAt: now })
  revalidatePath('/crex/hesap')
  return { id: cardId }
}

export async function loadCrexCard(cardId: string, amountInput: number) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const amount = Number(amountInput)
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000) throw new Error('Yüklenecek Crex miktarı 1 ile 1.000.000 arasında tam sayı olmalı.')
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [card] = await tx.select({ id: crexCards.id, status: crexCards.status }).from(crexCards).where(and(eq(crexCards.id, cardId), eq(crexCards.userId, userId))).limit(1)
    if (!card) throw new Error('Sanal kart bulunamadı.')
    if (card.status === 'closed') throw new Error('Kapatılmış karta yükleme yapılamaz.')
    if (card.status === 'frozen') throw new Error('Dondurulmuş karta yükleme yapılamaz. Önce kartın donmasını kaldır.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const balance = Number(wallet?.balance ?? 0)
    if (balance < amount) throw new Error(`Crex cüzdanında ${balance} Crex var. Yüklemek istediğin tutar bakiyeni aşıyor.`)
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -amount, reason: 'card_load', referenceId: crypto.randomUUID() })
    await tx.update(crexCards).set({ balance: sql`${crexCards.balance} + ${amount}`, updatedAt: new Date() }).where(eq(crexCards.id, cardId))
    return { balance: balance - amount }
  })
  revalidatePath('/crex/hesap')
  return result
}

export async function toggleCrexCardFreeze(cardId: string) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const [card] = await db.select({ id: crexCards.id, status: crexCards.status }).from(crexCards).where(and(eq(crexCards.id, cardId), eq(crexCards.userId, userId))).limit(1)
  if (!card) throw new Error('Sanal kart bulunamadı.')
  if (card.status === 'closed') throw new Error('Kapatılmış kartın durumu değiştirilemez.')
  const status = card.status === 'frozen' ? 'active' : 'frozen'
  await db.update(crexCards).set({ status, updatedAt: new Date() }).where(and(eq(crexCards.id, cardId), eq(crexCards.userId, userId)))
  revalidatePath('/crex/hesap')
  return { status }
}

export async function closeCrexCard(cardId: string) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [card] = await tx.select({ id: crexCards.id, status: crexCards.status, balance: crexCards.balance }).from(crexCards).where(and(eq(crexCards.id, cardId), eq(crexCards.userId, userId))).limit(1)
    if (!card) throw new Error('Sanal kart bulunamadı.')
    if (card.status === 'closed') throw new Error('Sanal kart zaten kapatılmış.')
    if (card.balance > 0) {
      await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: card.balance, reason: 'card_refund', referenceId: cardId })
    }
    await tx.update(crexCards).set({ balance: 0, status: 'closed', updatedAt: new Date() }).where(eq(crexCards.id, cardId))
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { balance: Number(wallet?.balance ?? 0), refunded: card.balance }
  })
  revalidatePath('/crex/hesap')
  return result
}

export async function transferCrex(formData: FormData) {
  const userId = await requireUser()
  await requireCrexAccount(userId)
  const identifier = String(formData.get('recipient') ?? '').trim()
  const amount = Number(formData.get('amount'))
  const note = String(formData.get('note') ?? '').trim()
  if (!identifier || identifier.length > 254) throw new Error('Alıcının e-posta adresini veya Crex hesap numarasını gir.')
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000) throw new Error('Gönderilecek Crex miktarı 1 ile 1.000.000 arasında tam sayı olmalı.')
  if (note.length > 120) throw new Error('Not en fazla 120 karakter olabilir.')

  let recipientId: string | undefined
  if (identifier.includes('@')) {
    const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, identifier.toLowerCase())).limit(1)
    recipientId = row?.id
  } else {
    const accountNumber = normalizeCrexAccountNumber(identifier)
    if (!/^CRX-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(accountNumber)) throw new Error('Crex hesap numarası CRX-XXXX-XXXX biçiminde olmalı.')
    const [row] = await db.select({ userId: userContactDetails.userId }).from(userContactDetails).where(eq(userContactDetails.accountNumber, accountNumber)).limit(1)
    recipientId = row?.userId
  }
  if (!recipientId) throw new Error('Alıcı Crex hesabı bulunamadı. E-posta adresini veya hesap numarasını kontrol et.')
  if (recipientId === userId) throw new Error('Kendi hesabına Crex gönderemezsin.')

  const transfer = await db.transaction(async (tx) => {
    const lockIds = [userId, recipientId].sort()
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockIds[0]}))`)
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${lockIds[1]}))`)
    const [recipientAccount] = await tx.select({ id: user.id, name: user.name, isSuspended: user.isSuspended, isClosed: user.isClosed, banned: user.banned }).from(user).where(eq(user.id, recipientId)).limit(1)
    if (!recipientAccount || recipientAccount.isSuspended || recipientAccount.isClosed || recipientAccount.banned) throw new Error('Alıcı hesabı şu anda Crex alamıyor.')
    const [recipientContact] = await tx.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, recipientId)).limit(1)
    if (!isCrexAccountComplete(recipientContact)) throw new Error('Alıcının Crex hesabı etkin değil.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const balance = Number(wallet?.balance ?? 0)
    if (balance < amount) throw new Error(`Cüzdanında ${balance} Crex var. Göndermek istediğin tutar bakiyeni aşıyor.`)
    const transferId = crypto.randomUUID()
    await tx.insert(crexTransfers).values({ id: transferId, senderId: userId, recipientId, amount, note })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -amount, reason: 'transfer_out', referenceId: transferId })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId: recipientId, amount, reason: 'transfer_in', referenceId: transferId })
    return { balance: balance - amount, recipientName: recipientAccount.name }
  })
  revalidatePath('/crex/hesap')
  return transfer
}
