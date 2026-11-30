'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, crexEntitlements, crexFonts, crexLedger, crexPurchases, publishRequests } from '@/lib/db/schema'
import { and, eq, sql } from 'drizzle-orm'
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
    const [app] = await tx.select({ id: apps.id, ownerId: apps.userId, answers: publishRequests.answers }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(and(eq(apps.id, appId), eq(apps.status, 'published'))).limit(1)
    if (!app) throw new Error('Uygulama mağazada bulunamadı.')
    if (app.ownerId === userId) throw new Error('Kendi uygulamanı satın alamazsın.')
    const alreadyOwned = await tx.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, userId), eq(crexPurchases.appId, appId))).limit(1)
    if (alreadyOwned.length) throw new Error('Bu uygulama zaten hesabında mevcut.')
    const answers = (app.answers ?? {}) as Record<string, unknown>
    const price = Number(answers.crexPrice ?? 0)
    if (!Number.isSafeInteger(price) || price <= 0) throw new Error('Uygulama Crex ile satışa açık değil.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    if (Number(wallet?.balance ?? 0) < price) throw new Error('Yeterli Crex bakiyen yok.')
    const purchaseId = crypto.randomUUID()
    await tx.insert(crexPurchases).values({ id: purchaseId, userId, appId, price })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -price, reason: 'app_purchase', referenceId: purchaseId })
    await tx.insert(crexEntitlements).values({ id: crypto.randomUUID(), userId, itemType: 'app', itemId: appId })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: 4, reason: 'purchase_reward', referenceId: purchaseId })
    const [updatedWallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { success: true, balance: Number(updatedWallet?.balance ?? 0) }
  }).then((result) => {
    revalidatePath('/')
    revalidatePath(`/apps/${appId}`)
    return result
  })
}

export async function buyFontWithCrex(fontId: string) {
  const userId = await requireUser()
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [font] = await tx.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, price: crexFonts.price }).from(crexFonts).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'approved'))).limit(1)
    if (!font) throw new Error('Yazı tipi mağazada bulunamadı.')
    if (font.ownerId === userId) throw new Error('Kendi yazı tipini satın alamazsın.')
    const [owned] = await tx.select({ id: crexEntitlements.id }).from(crexEntitlements).where(and(eq(crexEntitlements.userId, userId), eq(crexEntitlements.itemType, 'font'), eq(crexEntitlements.itemId, fontId))).limit(1)
    if (owned) throw new Error('Bu yazı tipi zaten hesabında mevcut.')
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    if (Number(wallet?.balance ?? 0) < font.price) throw new Error('Yeterli Crex bakiyen yok.')
    await tx.insert(crexEntitlements).values({ id: crypto.randomUUID(), userId, itemType: 'font', itemId: fontId })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -font.price, reason: 'font_purchase', referenceId: fontId })
    const [updatedWallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { balance: Number(updatedWallet?.balance ?? 0) }
  })
  revalidatePath('/crex')
  return result
}

export async function recordAppDownload(appId: string) {
  const userId = await requireUser()
  const [app] = await db.select({ id: apps.id, ownerId: apps.userId, packageUrl: apps.packageUrl, answers: publishRequests.answers }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(and(eq(apps.id, appId), eq(apps.status, 'published'))).limit(1)
  if (!app?.packageUrl) throw new Error('İndirilebilir paket bulunamadı.')
  if (app.ownerId === userId) throw new Error('Geliştirici kendi uygulamasını indirerek Crex kazanamaz.')
  const details = (app.answers ?? {}) as Record<string, unknown>
  if (details.pricing === 'Ücretli') {
    const [purchase] = await db.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, userId), eq(crexPurchases.appId, appId))).limit(1)
    if (!purchase) throw new Error('Ücretli uygulamayı indirmek için önce Crex ile satın al.')
  }
  const [existing] = await db.select({ id: crexEntitlements.id }).from(crexEntitlements).where(and(eq(crexEntitlements.userId, userId), eq(crexEntitlements.itemType, 'download'), eq(crexEntitlements.itemId, appId))).limit(1)
  if (!existing) {
    await db.transaction(async (tx) => {
      const [inserted] = await tx.insert(crexEntitlements).values({ id: crypto.randomUUID(), userId, itemType: 'download', itemId: appId }).onConflictDoNothing().returning({ id: crexEntitlements.id })
      if (inserted) await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: 2, reason: 'download_reward', referenceId: appId })
    })
  }
  revalidatePath('/')
  return app.packageUrl
}

export async function submitCrexFont(formData: FormData) {
  const ownerId = await requireUser()
  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const fileUrl = String(formData.get('fileUrl') ?? '').trim()
  const price = Number(formData.get('price'))
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 1000 || !Number.isSafeInteger(price) || price < 1 || price > 100000) throw new Error('Yazı tipi bilgileri geçersiz.')
  let parsed: URL
  try { parsed = new URL(fileUrl) } catch { throw new Error('Yazı tipi dosyası için geçerli bir HTTPS adresi gir.') }
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.public.blob.vercel-storage.com') || !parsed.pathname.startsWith(`/fonts/${ownerId}/`) || !/\.(otf|ttf|woff2?)$/i.test(parsed.pathname)) throw new Error('Yazı tipi dosyası bu hesaba ait değil veya desteklenmeyen biçimde.')
  await db.insert(crexFonts).values({ id: crypto.randomUUID(), ownerId, name, description, fileUrl, price, status: 'pending' })
  revalidatePath('/crex')
  revalidatePath('/admin')
}
