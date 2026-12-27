'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { crexLedger, storeAds } from '@/lib/db/schema'
import { CREX_AD_MAX_HOURS, CREX_AD_MIN_HOURS } from '@/lib/crex-account'
import { getCrexAdHourRate, requireActiveUser, requireCrexAccountFor } from '@/lib/crex-server'
import { and, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

function safeOwnerSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '')
}

function validateTargetUrl(value: string) {
  if (value.startsWith('/apps/')) {
    if (value.length > 300 || /\s/.test(value) || value.includes('//')) throw new Error('Reklam hedefi geçersiz.')
    return value
  }
  let parsed: URL
  try { parsed = new URL(value) } catch { throw new Error('Hedef adres https:// ile başlayan bir adres ya da mağaza içi uygulama bağlantısı olmalı.') }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.href.length > 500) throw new Error('Hedef adres güvenli bir HTTPS adresi olmalı.')
  return parsed.href
}

function validateAdImageUrl(value: string, userId: string) {
  if (!value) return null
  let parsed: URL
  try { parsed = new URL(value) } catch { throw new Error('Reklam görseli adresi geçersiz.') }
  if (parsed.protocol !== 'https:' || !parsed.hostname.endsWith('.public.blob.vercel-storage.com') || !parsed.pathname.startsWith(`/ads/${safeOwnerSegment(userId)}/`) || !/\.(jpe?g|png|webp)$/i.test(parsed.pathname)) {
    throw new Error('Reklam görseli bu hesaba ait değil veya görsel biçimi desteklenmiyor.')
  }
  return parsed.href
}

export async function submitStoreAd(formData: FormData) {
  const userId = await requireActiveUser()
  await requireCrexAccountFor(userId)
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user || session.user.id !== userId) throw new Error('Oturum doğrulanamadı. Yeniden giriş yapıp tekrar dene.')

  const title = String(formData.get('title') ?? '').trim()
  const tagline = String(formData.get('tagline') ?? '').trim()
  const targetUrl = validateTargetUrl(String(formData.get('targetUrl') ?? '').trim())
  const imageUrl = validateAdImageUrl(String(formData.get('imageUrl') ?? '').trim(), userId)
  const hours = Number(formData.get('hours'))
  if (title.length < 3 || title.length > 60) throw new Error('Reklam başlığı 3–60 karakter arasında olmalı.')
  if (tagline.length < 10 || tagline.length > 160) throw new Error('Reklam metni 10–160 karakter arasında olmalı.')
  if (!Number.isSafeInteger(hours) || hours < CREX_AD_MIN_HOURS || hours > CREX_AD_MAX_HOURS) throw new Error(`Yayın süresi ${CREX_AD_MIN_HOURS}–${CREX_AD_MAX_HOURS} saat arasında tam sayı olmalı.`)

  const ratePerHour = await getCrexAdHourRate()
  const totalCost = hours * ratePerHour
  if (!Number.isSafeInteger(totalCost) || totalCost <= 0) throw new Error('Reklam tutarı hesaplanamadı.')

  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const balance = Number(wallet?.balance ?? 0)
    if (balance < totalCost) throw new Error(`Bu reklam ${totalCost} Crex (${hours} saat × ${ratePerHour} Crex). Cüzdanında ${balance} Crex var; ${totalCost - balance} Crex daha kazanıp tekrar deneyebilirsin.`)
    const adId = crypto.randomUUID()
    await tx.insert(storeAds).values({ id: adId, userId, title, tagline, imageUrl, targetUrl, hours, ratePerHour, totalCost, status: 'pending' })
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: -totalCost, reason: 'ad_purchase', referenceId: adId })
    return { id: adId, cost: totalCost, balance: balance - totalCost }
  })
  revalidatePath('/advertise')
  revalidatePath('/admin')
  revalidatePath('/crex/hesap')
  revalidatePath('/')
  return result
}

export async function cancelStoreAd(adId: string) {
  const userId = await requireActiveUser()
  await requireCrexAccountFor(userId)
  const result = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [ad] = await tx.select({ id: storeAds.id, status: storeAds.status, totalCost: storeAds.totalCost }).from(storeAds).where(and(eq(storeAds.id, adId), eq(storeAds.userId, userId))).limit(1)
    if (!ad) throw new Error('Reklam bulunamadı.')
    if (ad.status !== 'pending') throw new Error('Yalnızca inceleme bekleyen reklamlar iptal edilip iade alınabilir.')
    const cancelled = await tx.update(storeAds).set({ status: 'cancelled', updatedAt: new Date() }).where(and(eq(storeAds.id, adId), eq(storeAds.status, 'pending'))).returning({ id: storeAds.id })
    if (cancelled.length === 0) throw new Error('Reklam başka bir işlemle güncellenmiş.')
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: ad.totalCost, reason: 'ad_refund', referenceId: ad.id })
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    return { balance: Number(wallet?.balance ?? 0), refunded: ad.totalCost }
  })
  revalidatePath('/advertise')
  revalidatePath('/admin')
  revalidatePath('/crex/hesap')
  revalidatePath('/')
  return result
}
