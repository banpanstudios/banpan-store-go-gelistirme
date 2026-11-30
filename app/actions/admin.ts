'use server'

import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'
import { adminSettings, apps, crexFonts, publishRequests, storeNotifications, user } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { verifyAdminChallenge } from '@/lib/admin-captcha'

const COOKIE_NAME = 'storego-admin'
const ADMIN_SESSION_VALUE = 'storego-admin-session-v2'

function secureEqual(candidate: string, expected: string) {
  const candidateBuffer = Buffer.from(candidate)
  const expectedBuffer = Buffer.from(expected)
  return candidateBuffer.length === expectedBuffer.length && timingSafeEqual(candidateBuffer, expectedBuffer)
}

function adminSignature() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error('Administrator session signing is not configured.')
  return createHmac('sha256', secret).update(ADMIN_SESSION_VALUE).digest('hex')
}

function adminCredentials() {
  const email = process.env.STOREGO_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.STOREGO_ADMIN_PASSWORD
  if (!email || !password || password.length < 12) throw new Error('Administrator credentials are not configured securely.')
  return { email, password }
}

export async function adminLogin(formData: FormData) {
  const challengeValid = await verifyAdminChallenge(String(formData.get('captchaToken') ?? ''), String(formData.get('captchaAnswer') ?? ''))
  if (!challengeValid) redirect('/admin/login?error=1')
  const email = String(formData.get('email') ?? '').trim().toLowerCase()
  const password = String(formData.get('password') ?? '')
  let credentials: ReturnType<typeof adminCredentials>
  try {
    credentials = adminCredentials()
  } catch {
    redirect('/admin/login?error=1')
  }
  if (!secureEqual(email, credentials.email) || !secureEqual(password, credentials.password)) redirect('/admin/login?error=1')
  const store = await cookies()
  store.set(COOKIE_NAME, adminSignature(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 4 })
  redirect('/admin')
}

export async function requireAdmin() {
  const value = (await cookies()).get(COOKIE_NAME)?.value
  if (!value || !secureEqual(value, adminSignature())) redirect('/admin/login')
}

async function requireAdminPassword(formData: FormData) {
  await requireAdmin()
  const candidate = String(formData.get('securityPassword') ?? '')
  const expected = adminCredentials().password
  if (!candidate || !secureEqual(candidate, expected)) throw new Error('Güvenlik parolası doğrulanamadı. İşlem yapılmadı.')
}

export async function verifyDeveloper(userId: string, formData: FormData) {
  await requireAdminPassword(formData)
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin')
}

export async function adminLogout() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
  redirect('/admin/login')
}

export async function approveApp(appId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [pending] = await db.select({ id: apps.id, userId: apps.userId }).from(apps).where(and(eq(apps.id, appId), eq(apps.status, 'pending_review'))).limit(1)
  if (!pending) throw new Error('Bu uygulama artık incelemede değil.')
  await db.update(apps).set({ status: 'published', updatedAt: new Date() }).where(eq(apps.id, appId))
  await db.update(publishRequests).set({ status: 'approved' }).where(eq(publishRequests.appId, appId))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: pending.userId, senderId: 'storego-admin', kind: 'notice', title: 'Uygulaman yayınlandı', body: 'Yönetici incelemesi tamamlandı ve uygulaman mağazada yayına alındı.' })
  revalidatePath('/')
  revalidatePath('/admin')
}

export async function approveCrexFont(fontId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [font] = await db.select({ ownerId: crexFonts.ownerId }).from(crexFonts).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending'))).limit(1)
  if (!font) throw new Error('Bu yazı tipi artık incelemede değil.')
  await db.update(crexFonts).set({ status: 'approved' }).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending')))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: font.ownerId, senderId: 'storego-admin', kind: 'notice', title: 'Yazı tipin mağazada', body: 'Yazı tipi başvurun onaylandı ve Crex mağazasında yayına alındı.' })
  revalidatePath('/admin')
  revalidatePath('/crex')
}

export async function rejectCrexFont(fontId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [font] = await db.select({ ownerId: crexFonts.ownerId }).from(crexFonts).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending'))).limit(1)
  if (!font) throw new Error('Bu yazı tipi artık incelemede değil.')
  await db.update(crexFonts).set({ status: 'rejected' }).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending')))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: font.ownerId, senderId: 'storego-admin', kind: 'notice', title: 'Yazı tipi başvurusu güncellendi', body: 'Yazı tipi başvurun bu incelemede onaylanmadı.' })
  revalidatePath('/admin')
}

export async function rejectApp(appId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [pending] = await db.select({ userId: apps.userId }).from(apps).where(and(eq(apps.id, appId), eq(apps.status, 'pending_review'))).limit(1)
  if (!pending) throw new Error('Bu uygulama artık incelemede değil.')
  await db.update(apps).set({ status: 'rejected', updatedAt: new Date() }).where(eq(apps.id, appId))
  await db.update(publishRequests).set({ status: 'rejected' }).where(eq(publishRequests.appId, appId))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: pending.userId, senderId: 'storego-admin', kind: 'notice', title: 'Yayın başvurusu güncellendi', body: 'Uygulamanın yayın başvurusu bu incelemede onaylanmadı. Geliştirici panelinden bilgileri gözden geçirebilirsin.' })
  revalidatePath('/admin')
}

export async function revokeDeveloper(userId: string, formData: FormData) {
  await requireAdminPassword(formData)
  await db.update(user).set({ emailVerified: false, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin')
}

export async function updateAccountModeration(formData: FormData) {
  await requireAdminPassword(formData)
  const userId = String(formData.get('userId') ?? '')
  const status = String(formData.get('status') ?? '')
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 240)
  if (!userId || !['active', 'suspended', 'closed'].includes(status)) throw new Error('Hesap durumu geçersiz.')
  await db.update(user).set({ isSuspended: status === 'suspended', isClosed: status === 'closed', banned: status !== 'active', banReason: status === 'suspended' ? (reason || 'Yönetici tarafından askıya alındı') : null, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin')
  revalidatePath('/')
}

export async function updateAccountBadge(formData: FormData) {
  await requireAdminPassword(formData)
  const userId = String(formData.get('userId') ?? '')
  const badge = String(formData.get('badge') ?? 'none')
  if (!userId || !['none', 'verified', 'featured', 'trusted'].includes(badge)) throw new Error('Rozet seçimi geçersiz.')
  await db.update(user).set({ badge, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/admin')
}

export async function sendAdminMessage(formData: FormData) {
  await requireAdminPassword(formData)
  const recipient = String(formData.get('recipient') ?? '')
  const kind = String(formData.get('kind') ?? 'notice')
  const title = String(formData.get('title') ?? '').trim()
  const body = String(formData.get('body') ?? '').trim()
  if (!['notice', 'message'].includes(kind) || title.length < 2 || title.length > 120 || body.length < 2 || body.length > 2000) throw new Error('Bildirim bilgileri geçersiz.')
  const recipients = recipient === 'all'
    ? await db.select({ id: user.id }).from(user).where(and(eq(user.isSuspended, false), eq(user.isClosed, false)))
    : await db.select({ id: user.id }).from(user).where(eq(user.id, recipient)).limit(1)
  if (!recipients.length) throw new Error('Alıcı hesap bulunamadı.')
  await db.insert(storeNotifications).values(recipients.map((target) => ({ id: crypto.randomUUID(), userId: target.id, senderId: 'storego-admin', kind, title, body })))
  revalidatePath('/')
  revalidatePath('/admin')
}

export async function updateAdminSettings(formData: FormData) {
  await requireAdminPassword(formData)
  const values = {
    requireVerifiedDevelopers: formData.get('requireVerifiedDevelopers') === 'on',
    allowAppSubmissions: formData.get('allowAppSubmissions') === 'on',
    updatedAt: new Date(),
  }
  await db.insert(adminSettings).values({ id: 'default', ...values }).onConflictDoUpdate({ target: adminSettings.id, set: values })
  revalidatePath('/admin')
}

export async function getAdminData() {
  await requireAdmin()
  const [users, settingsRows] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, isSuspended: user.isSuspended, isClosed: user.isClosed, badge: user.badge, createdAt: user.createdAt }).from(user).orderBy(user.createdAt),
    db.select().from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
  ])
  const settings = settingsRows[0] ?? { requireVerifiedDevelopers: true, allowAppSubmissions: true }
  const pendingApps = await db.select({ id: apps.id, name: apps.name, userId: apps.userId, userName: user.name, userEmail: user.email, status: apps.status, createdAt: apps.createdAt, category: apps.category, description: apps.description, version: apps.version, answers: publishRequests.answers }).from(apps).leftJoin(user, eq(user.id, apps.userId)).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(eq(apps.status, 'pending_review'))
  const [publishedApps, pendingFonts] = await Promise.all([
    db.select({ id: apps.id, name: apps.name, userId: apps.userId, status: apps.status, createdAt: apps.createdAt }).from(apps).where(eq(apps.status, 'published')),
    db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, name: crexFonts.name, description: crexFonts.description, fileUrl: crexFonts.fileUrl, price: crexFonts.price, ownerName: user.name, ownerEmail: user.email }).from(crexFonts).leftJoin(user, eq(user.id, crexFonts.ownerId)).where(eq(crexFonts.status, 'pending')),
  ])
  return { users, pendingApps, publishedApps, pendingFonts, settings }
}
