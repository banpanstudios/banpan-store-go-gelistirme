'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, publishRequests } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { del } from '@vercel/blob'
import { isAccountRestricted } from '@/lib/account-access'
import { randomInt } from 'node:crypto'

async function userId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış. İşlem yapılamıyor.')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup')
  return session.user.id
}

async function getAppSubmissionBlockReason() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açmanız gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış. İşlem yapılamıyor.')
  if (!session.user.twoFactorEnabled) return 'Uygulama yayımlamadan önce zorunlu iki adımlı doğrulamayı etkinleştir.'
  const [settings] = await db.select().from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  if (settings?.allowAppSubmissions === false) return 'Yeni uygulama başvuruları şu anda yönetici tarafından duraklatıldı.'
  if (settings?.requireVerifiedDevelopers !== false && !session.user.emailVerified) return 'Uygulamalar yüklemek için BANPAN Store Go hesabınızın doğrulanması gereklidir.'
  return null
}

export async function createApp(formData: FormData) {
  const ownerId = await userId()
  const blockReason = await getAppSubmissionBlockReason()
  if (blockReason) return { ok: false as const, error: blockReason }
  const name = String(formData.get('name') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || 'Productivity')
  const version = String(formData.get('version') || '1.0.0').trim()
  const packageUrl = String(formData.get('packageUrl') || '')
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 2000) throw new Error('Uygulama adı veya açıklaması geçersiz.')
  if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) return { ok: false as const, error: 'Sürümü 1.2.3 biçiminde gir.' }
  let parsedPackageUrl: URL
  try {
    parsedPackageUrl = new URL(packageUrl)
  } catch {
    throw new Error('Önce uygulama paketini yükle.')
  }
  if (parsedPackageUrl.protocol !== 'https:' || parsedPackageUrl.search || parsedPackageUrl.hash || !parsedPackageUrl.hostname.endsWith('.public.blob.vercel-storage.com') || !parsedPackageUrl.pathname.startsWith(`/packages/${ownerId}/`) || !/\.(apk|exe|zip)$/i.test(parsedPackageUrl.pathname)) {
    throw new Error('Yüklenen paket bu geliştirici hesabına ait değil veya desteklenmeyen bir dosya.')
  }
  const id = crypto.randomUUID()
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id.slice(0, 6)}`
  await db.insert(apps).values({ id, userId: ownerId, name, slug, category, description, icon: name.slice(0, 1).toUpperCase(), version, packageUrl })
  revalidatePath('/')
  revalidatePath('/publish')
  return { ok: true as const, id }
}

export async function deleteApp(appId: string) {
  const ownerId = await userId()
  const owned = await db.select({ packageUrl: apps.packageUrl }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  if (owned.length === 0) throw new Error('Bu uygulamayı silme yetkiniz yok.')
  await db.delete(publishRequests).where(and(eq(publishRequests.appId, appId), eq(publishRequests.userId, ownerId)))
  await db.delete(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  if (owned[0].packageUrl) await del(owned[0].packageUrl)
  revalidatePath('/')
}

export async function unpublishApp(appId: string) {
  const ownerId = await userId()
  const result = await db.update(apps).set({ status: 'draft', updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId), eq(apps.status, 'published'))).returning({ id: apps.id })
  if (result.length === 0) throw new Error('Yalnızca yayındaki kendi uygulamanı yayından kaldırabilirsin.')
  await db.update(publishRequests).set({ status: 'withdrawn' }).where(and(eq(publishRequests.appId, appId), eq(publishRequests.userId, ownerId)))
  revalidatePath('/')
  revalidatePath('/publish')
}

function validatePreviewUrl(value: string) {
  const trimmed = value.trim()
  if (!trimmed) return ''
  if (trimmed.length > 500) throw new Error('Web önizleme adresi çok uzun.')
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    throw new Error('Web önizleme adresi geçerli bir HTTPS adresi olmalı.')
  }
  if (parsed.protocol !== 'https:' || parsed.username || parsed.password) throw new Error('Web önizleme adresi güvenlik için HTTPS olmalı.')
  return parsed.toString()
}

export async function submitPublishRequest(formData: FormData) {
  const ownerId = await userId()
  const blockReason = await getAppSubmissionBlockReason()
  if (blockReason) return { ok: false as const, error: blockReason }
  const appId = String(formData.get('appId'))
  const owned = await db.select({ id: apps.id, status: apps.status }).from(apps).where(and(eq(apps.id, appId), eq(apps.userId, ownerId))).limit(1)
  if (!owned[0] || !['draft', 'rejected'].includes(owned[0].status)) throw new Error('Bu uygulama için yayın başvurusu gönderilemiyor.')
  const pricing = String(formData.get('pricing') || 'Ücretsiz')
  const crexPrice = Number(formData.get('crexPrice') || 0)
  if (!['Ücretsiz', 'Ücretli'].includes(pricing) || !Number.isSafeInteger(crexPrice) || (pricing === 'Ücretli' && (crexPrice < 1 || crexPrice > 100000))) throw new Error('Uygulama fiyatı geçersiz.')
  const submissionId = randomInt(10_000_000_000, 100_000_000_000).toString()
  const answers = {
    submissionId,
    content: String(formData.get('content') || ''),
    privacy: String(formData.get('privacy') || ''),
    permissions: String(formData.get('permissions') || ''),
    support: String(formData.get('support') || ''),
    developerName: String(formData.get('developerName') || ''),
    developerLogo: String(formData.get('developerLogo') || ''),
    reason: String(formData.get('reason') || ''),
    highlights: String(formData.get('highlights') || ''),
    copyright: String(formData.get('copyright') || ''),
    legalTerms: String(formData.get('legalTerms') || ''),
    ageRating: String(formData.get('ageRating') || ''),
    policyUrl: String(formData.get('policyUrl') || ''),
    collectedData: String(formData.get('collectedData') || ''),
    pricing,
    crexPrice: pricing === 'Ücretli' ? crexPrice : 0,
    inAppPurchases: String(formData.get('inAppPurchases') || 'Hayır'),
    regions: String(formData.get('regions') || 'Tüm ülkeler'),
    previewUrl: validatePreviewUrl(String(formData.get('previewUrl') || '')),
  }
  await db.insert(publishRequests).values({ id: crypto.randomUUID(), appId, userId: ownerId, answers })
  await db.update(apps).set({ status: 'pending_review', updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  revalidatePath('/')
  return { ok: true as const, submissionId }
}
