'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, crexEntitlements, crexFonts, crexLedger, crexPurchases, publishRequests } from '@/lib/db/schema'
import { and, eq, isNull, lte, or, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isAccountRestricted } from '@/lib/account-access'

async function requireUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açmanız gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap kısıtlı olduğu için bu işlem yapılamıyor.')
  return session.user.id
}

async function balanceFor(userId: string) {
  const [row] = await db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
  return Number(row?.balance ?? 0)
}

export async function getCrexBalance() {
  return balanceFor(await requireUser())
}

export async function buyAppWithCrex(appId: string) {
  const userId = await requireUser()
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
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [product] = await tx.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, price: crexFonts.price, productType: crexFonts.productType }).from(crexFonts).where(and(eq(crexFonts.id, productId), eq(crexFonts.status, 'approved'))).limit(1)
    if (!product) throw new Error('Ürün mağazada bulunamadı.')
    if (product.ownerId === userId) throw new Error('Kendi ürününü satın alamazsın.')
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
