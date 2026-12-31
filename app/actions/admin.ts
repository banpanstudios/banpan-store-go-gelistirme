'use server'

import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies, headers } from 'next/headers'
import { db } from '@/lib/db'
import { adminSettings, appReviews, apps, authenticodeJobs, crexFonts, crexLedger, crexPlans, developerIdentities, developerKeyHistory, digitalSignatures, packageSecurityAnalyses, publisherProfiles, publishRequests, securityAuditLogs, signingCertificates, storeAccountModerationEvents, storeAds, storeNotifications, storeUpdates, user } from '@/lib/db/schema'
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { verifyAdminChallenge } from '@/lib/admin-captcha'
import { calculatePackageSha256, verifyPackageArtifact } from '@/lib/package-validation'
import { verifyDeveloperPackageSignature } from '@/lib/package-signing'
import { resolveExpectedPublishers, runPackageSecurityAnalysis, runPublishSecurityWorkflow, verifyAppSecurityState } from '@/lib/security/workflow'
import { sendPushNotices } from '@/lib/web-push'
import { adminCookieDomain, DEFAULT_ADMIN_PORTAL_URL, resolveAdminHandoffUrl } from '@/lib/admin-portal'
import { normalizeStoreStyle, STORE_STYLE_IDS, type StoreStyleId } from '@/lib/store-style'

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
  const requestHeaders = await headers()
  store.set(COOKIE_NAME, adminSignature(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', domain: adminCookieDomain(requestHeaders.get('host')), maxAge: 60 * 60 * 4 })
  redirect(`/admin/login/complete?returnTo=${encodeURIComponent(resolveAdminHandoffUrl(String(formData.get('returnTo') ?? '')))}`)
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

export async function verifyAppPackage(formData: FormData) {
  await requireAdminPassword(formData)
  const appId = String(formData.get('appId') ?? '')
  const [app] = await db.select({ packageUrl: apps.packageUrl, packageFileName: apps.packageFileName, packageSha256: apps.packageSha256, packageSignature: apps.packageSignature, packageSigningPublicKey: apps.packageSigningPublicKey }).from(apps).where(eq(apps.id, appId)).limit(1)
  if (!app?.packageUrl) throw new Error('Uygulama paket dosyası bulunamadı.')
  const fileName = app.packageFileName || new URL(app.packageUrl).pathname.split('/').pop() || ''
  let packageFormat = 'invalid'
  let packageFormatVerified = false
  let packageSignatureVerified = false
  let packageFormatError: string | null = null
  try {
    const result = await verifyPackageArtifact(app.packageUrl, fileName)
    packageFormat = result.format
    packageFormatVerified = true
  } catch (cause) {
    packageFormat = 'invalid'
    packageFormatError = cause instanceof Error ? cause.message : null
  }
  if (packageFormatVerified && app.packageSha256 && app.packageSignature && app.packageSigningPublicKey) {
    try {
      await verifyDeveloperPackageSignature({ packageUrl: app.packageUrl, expectedSha256: app.packageSha256, signature: app.packageSignature, publicKeyPem: app.packageSigningPublicKey })
      packageSignatureVerified = true
    } catch {
      packageSignatureVerified = false
    }
  }
  let packageFileType = ''
  let packageSecurityPassed = false
  let packageSecurityReason: string | null = null
  let packageManifestPublisher = ''
  if (packageFormatVerified) {
    try {
      const analysis = await runPackageSecurityAnalysis({ packageUrl: app.packageUrl, fileName, appId, expectedPublishers: await resolveExpectedPublishers() })
      packageFileType = analysis.report.detectedFileType
      packageSecurityPassed = analysis.report.passed
      packageSecurityReason = analysis.report.failureReason
      packageManifestPublisher = analysis.report.manifest.publisher ?? ''
    } catch (cause) {
      packageSecurityReason = cause instanceof Error ? cause.message : 'Güvenlik analizi tamamlanamadı.'
    }
  }
  const securityOk = packageFormatVerified && packageSignatureVerified && packageSecurityPassed
  const reviewReason = securityOk ? null : packageSecurityReason ?? (packageFormatVerified ? (packageSignatureVerified ? 'Paket güvenlik analizini geçemedi.' : 'Geliştirici paket imzası doğrulanamadı.') : packageFormatError ?? 'MSIX/PWA paketi ön işlem denetimini geçemedi.')
  await db.update(apps).set({ packageFormat: packageFormatVerified ? packageFormat : 'invalid', packageFormatVerified, packageSignatureVerified, packageFileType, packageSecurityPassed, packageSecurityReason, packageManifestPublisher, packageFileName: fileName, reviewStage: securityOk ? 'certification' : 'preprocessing_failed', reviewReason, updatedAt: new Date() }).where(eq(apps.id, appId))
  revalidatePath('/admin')
}

export async function approveApp(appId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [pending] = await db.select({ id: apps.id, userId: apps.userId, packageFormatVerified: apps.packageFormatVerified, packageSignatureVerified: apps.packageSignatureVerified, packageSecurityPassed: apps.packageSecurityPassed, packageFileType: apps.packageFileType, metaVerifierPassed: apps.metaVerifierPassed, screenshots: apps.screenshots, scheduledPublishAt: apps.scheduledPublishAt }).from(apps).where(and(eq(apps.id, appId), eq(apps.status, 'pending_review'))).limit(1)
  if (!pending) throw new Error('Bu uygulama artık incelemede değil.')
  if (!pending.metaVerifierPassed) throw new Error('BANPAN TXT Meta Verifier doğrulaması geçmeden onaylanamaz.')
  if (pending.screenshots.length < 3 || pending.screenshots.length > 14) throw new Error('Sertifikasyon için 3–14 ekran görüntüsü gerekli.')
  const [request] = await db.select({ answers: publishRequests.answers }).from(publishRequests).where(and(eq(publishRequests.appId, appId), eq(publishRequests.status, 'pending'))).orderBy(desc(publishRequests.createdAt)).limit(1)
  const answers = request?.answers as { publishMode?: string; screenshotsDescription?: string } | undefined
  if (!answers?.screenshotsDescription || answers.screenshotsDescription.trim().length < 10 || answers.screenshotsDescription.length > 1200) throw new Error('Sertifikasyon ekran görüntülerinin açıklaması eksik veya geçersiz.')
  const publishMode = answers?.publishMode ?? 'immediate'
  if (!pending.packageFormatVerified || !pending.packageSignatureVerified || !pending.packageSecurityPassed) throw new Error('Yayınlamadan önce paket biçimini, güvenlik analizini ve geliştirici imzasını doğrula.')
  const securityState = await verifyAppSecurityState(appId)
  if (!securityState.eligible) {
    throw new Error(`Güvenlik doğrulaması tamamlanmadan onaylanamaz: ${securityState.reason}`)
  }
  const scheduled = publishMode === 'scheduled' && pending.scheduledPublishAt && pending.scheduledPublishAt.getTime() > Date.now()
  const nextStatus = publishMode === 'after_certification' ? 'approved_waiting' : scheduled ? 'scheduled' : 'published'
  await db.update(apps).set({ status: nextStatus, reviewStage: nextStatus === 'published' ? 'published' : 'certified', reviewReason: null, updatedAt: new Date() }).where(eq(apps.id, appId))
  await db.update(publishRequests).set({ status: 'approved' }).where(eq(publishRequests.appId, appId))
  const notice = nextStatus === 'published' ? ['Uygulaman yayınlandı', 'Sertifikasyon tamamlandı ve uygulaman mağazada yayına alındı.'] : nextStatus === 'scheduled' ? ['Uygulaman sertifikalandı', `Sertifikasyon tamamlandı. Uygulaman ${pending.scheduledPublishAt?.toLocaleString('tr-TR')} tarihinde otomatik yayınlanacak.`] : ['Uygulaman sertifikalandı', 'Sertifikasyon tamamlandı. Hazır olduğunda Uygulamalarım sayfasından yayınlayabilirsin.']
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: pending.userId, senderId: 'storego-admin', kind: 'notice', title: notice[0], body: notice[1] })
  revalidatePath('/')
  revalidatePath('/admin')
}

export async function approveCrexFont(fontId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [font] = await db.select({ ownerId: crexFonts.ownerId }).from(crexFonts).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending'))).limit(1)
  if (!font) throw new Error('Bu yazı tipi artık incelemede değil.')
  await db.update(crexFonts).set({ status: 'approved' }).where(and(eq(crexFonts.id, fontId), eq(crexFonts.status, 'pending')))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: font.ownerId, senderId: 'storego-admin', kind: 'notice', title: 'Crex ürünün onaylandı.', body: 'Ürün başvurun onaylandı ve Crex mağazasında yayına alındı.' })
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

export async function createAdminCrexPlan(formData: FormData) {
  await requireAdminPassword(formData)
  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const price = Number(formData.get('price'))
  const durationDays = Number(formData.get('durationDays'))
  const conversationLimit = Number(formData.get('conversationLimit'))
  const databaseMb = Number(formData.get('databaseMb'))
  const serverMb = Number(formData.get('serverMb'))
  if (name.length < 2 || name.length > 80 || description.length < 10 || description.length > 1000) throw new Error('Plan adı 2–80, açıklaması 10–1000 karakter olmalı.')
  if (!Number.isSafeInteger(price) || price < 1 || price > 1_000_000) throw new Error('Crex fiyatı 1 ile 1.000.000 arasında tam sayı olmalı.')
  if (!Number.isSafeInteger(durationDays) || durationDays < 1 || durationDays > 365) throw new Error('Plan süresi 1 ile 365 gün arasında olmalı.')
  if (!Number.isSafeInteger(conversationLimit) || conversationLimit < 0 || conversationLimit > 10_000) throw new Error('Sohbet limiti 0 ile 10.000 arasında olmalı.')
  if (![databaseMb, serverMb].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1_000_000)) throw new Error('Veri tabanı ve sunucu değerleri 0 ile 1.000.000 MB arasında olmalı.')
  const [plan] = await db.insert(crexPlans).values({ id: crypto.randomUUID(), ownerId: 'storego-admin', name, description, price, durationDays, conversationLimit, databaseMb, serverMb, familySharingEnabled: false, familyMemberLimit: 0, adminManaged: true, status: 'approved' }).returning({ id: crexPlans.id, name: crexPlans.name })
  await db.insert(securityAuditLogs).values({ id: crypto.randomUUID(), actor: 'storego-admin', action: 'admin_crex_plan_created', targetType: 'crex_plan', targetId: plan.id, severity: 'info', outcome: 'success', message: 'Yönetici Crex planı oluşturuldu.', detail: { planName: plan.name, price, durationDays, conversationLimit, databaseMb, serverMb } })
  revalidatePath('/admin')
  revalidatePath('/crex')
  revalidatePath('/crex/planlar')
}

export async function approveCrexPlan(planId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const plan = await db.transaction(async (tx) => {
    const [approved] = await tx.update(crexPlans).set({ status: 'approved', rejectionReason: null, updatedAt: new Date() }).where(and(eq(crexPlans.id, planId), eq(crexPlans.status, 'pending'))).returning({ id: crexPlans.id, ownerId: crexPlans.ownerId, name: crexPlans.name })
    if (!approved) throw new Error('Bu plan artık inceleme beklemiyor.')
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: approved.ownerId, senderId: 'storego-admin', kind: 'notice', title: 'Crex planın onaylandı', body: `${approved.name} planın Crex mağazasında yayımlandı.` })
    await tx.insert(securityAuditLogs).values({ id: crypto.randomUUID(), actor: 'storego-admin', action: 'crex_plan_approved', targetType: 'crex_plan', targetId: approved.id, severity: 'info', outcome: 'success', message: 'Crex planı onaylandı.', detail: { planName: approved.name } })
    return approved
  })
  revalidatePath('/admin')
  revalidatePath('/crex')
}

export async function rejectCrexPlan(planId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const reason = String(formData.get('reason') ?? '').trim()
  if (reason.length < 10 || reason.length > 1000) throw new Error('Ret gerekçesi 10–1000 karakter arasında olmalı.')
  const plan = await db.transaction(async (tx) => {
    const [rejected] = await tx.update(crexPlans).set({ status: 'rejected', rejectionReason: reason, updatedAt: new Date() }).where(and(eq(crexPlans.id, planId), eq(crexPlans.status, 'pending'))).returning({ id: crexPlans.id, ownerId: crexPlans.ownerId, name: crexPlans.name })
    if (!rejected) throw new Error('Bu plan artık inceleme beklemiyor.')
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: rejected.ownerId, senderId: 'storego-admin', kind: 'notice', title: 'Crex planı güncellendi', body: `${rejected.name} planı bu incelemede onaylanmadı: ${reason}` })
    await tx.insert(securityAuditLogs).values({ id: crypto.randomUUID(), actor: 'storego-admin', action: 'crex_plan_rejected', targetType: 'crex_plan', targetId: rejected.id, severity: 'warning', outcome: 'success', message: 'Crex planı reddedildi.', detail: { planName: rejected.name, reason } })
    return rejected
  })
  revalidatePath('/admin')
  revalidatePath('/crex')
}

export async function adjustUserCrex(formData: FormData) {
  await requireAdminPassword(formData)
  const userId = String(formData.get('userId') ?? '').trim()
  const direction = String(formData.get('direction') ?? '')
  const amount = Number(formData.get('amount'))
  const note = String(formData.get('note') ?? '').trim()
  if (!userId || userId.length > 100 || !['give', 'take'].includes(direction) || !Number.isSafeInteger(amount) || amount < 1 || amount > 1_000_000 || note.length < 3 || note.length > 120) throw new Error('Crex bakiyesi düzenleme bilgileri geçersiz.')
  const [target] = await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  if (!target) throw new Error('Kullanıcı bulunamadı.')
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, userId))
    const balance = Number(wallet?.balance ?? 0)
    if (direction === 'take' && balance < amount) throw new Error(`Kullanıcının bakiyesi ${balance} Crex; bu miktar düşülemez.`)
    const referenceId = crypto.randomUUID()
    const ledgerAmount = direction === 'give' ? amount : -amount
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId, amount: ledgerAmount, reason: 'admin_adjustment', referenceId })
    await tx.insert(securityAuditLogs).values({ id: crypto.randomUUID(), actor: 'storego-admin', action: 'crex_admin_adjustment', targetType: 'user', targetId: userId, severity: 'warning', outcome: 'success', message: 'Yönetici Crex bakiyesini düzenledi.', detail: { direction, amount, note, balanceBefore: balance, balanceAfter: balance + ledgerAmount } })
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId, senderId: 'storego-admin', kind: 'notice', title: direction === 'give' ? 'Crex bakiyene puan eklendi' : 'Crex bakiyenden puan düşüldü', body: `${amount} Crex ${direction === 'give' ? 'eklendi' : 'düşüldü'}. Açıklama: ${note}` })
  })
  revalidatePath('/admin')
  revalidatePath('/crex')
  revalidatePath('/crex/hesap')
}

export async function rejectApp(appId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const reason = String(formData.get('reason') ?? '').trim()
  if (reason.length < 10 || reason.length > 1000) throw new Error('Ret gerekçesi 10–1000 karakter arasında olmalı.')
  const [pending] = await db.select({ userId: apps.userId, name: apps.name }).from(apps).where(and(eq(apps.id, appId), eq(apps.status, 'pending_review'))).limit(1)
  if (!pending) throw new Error('Bu uygulama artık incelemede değil.')
  await db.update(apps).set({ status: 'rejected', reviewStage: 'rejected', reviewReason: reason, updatedAt: new Date() }).where(eq(apps.id, appId))
  await db.update(publishRequests).set({ status: 'rejected' }).where(eq(publishRequests.appId, appId))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: pending.userId, senderId: 'storego-admin', kind: 'notice', title: 'Yayın başvurusu reddedildi', body: `${pending.name} başvurusu: ${reason}` })
  revalidatePath('/')
  revalidatePath('/publish')
  revalidatePath('/admin')
}

export async function updateAppLifecycle(formData: FormData) {
  await requireAdminPassword(formData)
  const appId = String(formData.get('appId') ?? '')
  const action = String(formData.get('action') ?? '')
  const [app] = await db.select({ id: apps.id, slug: apps.slug, name: apps.name, userId: apps.userId, status: apps.status, storeHiddenUntil: apps.storeHiddenUntil }).from(apps).where(eq(apps.id, appId)).limit(1)
  if (!app) throw new Error('Uygulama bulunamadı.')

  const now = new Date()
  let status = app.status
  let storeHiddenUntil = app.storeHiddenUntil
  let requestStatus: string | null = null
  let noticeTitle = ''
  let noticeBody = ''

  if (action === 'suspend') {
    if (app.status !== 'published') throw new Error('Yalnızca yayındaki uygulamalar askıya alınabilir.')
    status = 'suspended'
    storeHiddenUntil = null
    requestStatus = 'suspended'
    noticeTitle = 'Uygulaman geçici olarak askıya alındı'
    noticeBody = 'Yönetici uygulamanı mağazadan geçici olarak askıya aldı. Ayrıntılar için destek ekibiyle iletişime geçebilirsin.'
  } else if (action === 'publish') {
    if (app.status !== 'suspended') throw new Error('Yalnızca askıya alınmış uygulamalar yeniden yayınlanabilir.')
    status = 'published'
    storeHiddenUntil = null
    requestStatus = 'approved'
    noticeTitle = 'Uygulaman yeniden yayınlandı'
    noticeBody = 'Uygulaman yönetici tarafından tekrar mağazada yayınlandı.'
  } else if (action === 'hide') {
    if (app.status !== 'published') throw new Error('Yalnızca yayındaki uygulamalar geçici olarak kaldırılabilir.')
    const days = Number(formData.get('hideDays'))
    if (![1, 7, 30, 90].includes(days)) throw new Error('Geçici kaldırma süresi geçersiz.')
    storeHiddenUntil = new Date(now.getTime() + days * 24 * 60 * 60 * 1000)
    noticeTitle = 'Uygulaman geçici olarak mağazadan gizlendi'
    noticeBody = `Uygulaman yaklaşık ${days} gün sonra otomatik olarak yeniden mağazada görünecek.`
  } else if (action === 'show') {
    if (app.status !== 'published') throw new Error('Yalnızca yayındaki uygulamalar görünür yapılabilir.')
    storeHiddenUntil = null
    noticeTitle = 'Uygulaman tekrar mağazada görünür'
    noticeBody = 'Yönetici uygulamanın geçici mağaza gizlemesini kaldırdı.'
  } else if (action === 'remove') {
    if (app.status === 'removed') throw new Error('Uygulama zaten mağazadan kaldırılmış.')
    status = 'removed'
    storeHiddenUntil = null
    requestStatus = 'removed'
    noticeTitle = 'Uygulaman mağazadan kaldırıldı'
    noticeBody = 'Uygulaman mağaza listelemelerinden kaldırıldı. Yönetici panelinden geri yüklenebilir.'
  } else if (action === 'restore') {
    if (app.status !== 'removed') throw new Error('Yalnızca mağazadan kaldırılmış uygulamalar geri yüklenebilir.')
    status = 'draft'
    storeHiddenUntil = null
    requestStatus = 'withdrawn'
    noticeTitle = 'Uygulaman taslaklara geri yüklendi'
    noticeBody = 'Uygulaman mağazada yayınlanmıyor. Geliştirici panelinden yeni bir yayın başvurusu gönderebilirsin.'
  } else {
    throw new Error('Uygulama işlemi geçersiz.')
  }

  await db.update(apps).set({ status, storeHiddenUntil, updatedAt: now }).where(eq(apps.id, appId))
  if (requestStatus) await db.update(publishRequests).set({ status: requestStatus }).where(eq(publishRequests.appId, appId))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: app.userId, senderId: 'storego-admin', kind: 'notice', title: noticeTitle, body: noticeBody })
  revalidatePath('/')
  revalidatePath('/apps')
  revalidatePath('/crex')
  revalidatePath(`/apps/${app.slug}`)
  revalidatePath('/publish')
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
  const submittedReason = String(formData.get('reason') ?? '').trim().slice(0, 240)
  if (!userId || !['active', 'suspended', 'closed'].includes(status)) throw new Error('Hesap durumu geçersiz.')
  const [account] = await db.select({ id: user.id, isSuspended: user.isSuspended, isClosed: user.isClosed }).from(user).where(eq(user.id, userId)).limit(1)
  if (!account) throw new Error('Hesap bulunamadı.')
  const previousStatus = account.isClosed ? 'closed' : account.isSuspended ? 'suspended' : 'active'
  const reason = status === 'active'
    ? submittedReason || 'Yönetici kısıtlamayı kaldırdı.'
    : submittedReason || (status === 'suspended' ? 'Yönetici tarafından askıya alındı.' : 'Yönetici tarafından kapatıldı.')
  const now = new Date()
  await db.transaction(async (tx) => {
    await tx.update(user).set({ isSuspended: status === 'suspended', isClosed: status === 'closed', banned: status !== 'active', banReason: status === 'active' ? null : reason, updatedAt: now }).where(eq(user.id, userId))
    if (previousStatus !== status || submittedReason) {
      await tx.insert(storeAccountModerationEvents).values({ id: crypto.randomUUID(), userId, actor: 'storego-admin', status, reason, createdAt: now })
    }
  })
  revalidatePath('/admin')
  revalidatePath('/admin/accounts')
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
  let recipients: { id: string }[]
  if (recipient === 'all') {
    recipients = await db.select({ id: user.id }).from(user).where(and(eq(user.isSuspended, false), eq(user.isClosed, false)))
  } else if (recipient === 'developers') {
    const [appOwners, identities] = await Promise.all([
      db.selectDistinct({ id: apps.userId }).from(apps),
      db.select({ id: developerIdentities.userId }).from(developerIdentities),
    ])
    const developerIds = Array.from(new Set([...appOwners, ...identities].map((row) => row.id).filter(Boolean)))
    recipients = developerIds.length === 0
      ? []
      : await db.select({ id: user.id }).from(user).where(and(inArray(user.id, developerIds), eq(user.isSuspended, false), eq(user.isClosed, false)))
  } else {
    recipients = await db.select({ id: user.id }).from(user).where(eq(user.id, recipient)).limit(1)
  }
  if (!recipients.length) throw new Error(recipient === 'developers' ? 'Bildirim gönderilecek geliştirici hesabı bulunamadı.' : 'Alıcı hesap bulunamadı.')
  await db.insert(storeNotifications).values(recipients.map((target) => ({ id: crypto.randomUUID(), userId: target.id, senderId: 'storego-admin', kind, title, body })))
  try {
    await sendPushNotices(recipients.map((target) => ({ userId: target.id, title, body })))
  } catch {
    // The in-app inbox remains authoritative if an external push service is temporarily unavailable.
  }
  revalidatePath('/')
  revalidatePath('/admin')
}

export async function updateAdminSettings(formData: FormData) {
  await requireAdminPassword(formData)
  const downloadReward = Number(formData.get('downloadReward'))
  const purchaseReward = Number(formData.get('purchaseReward'))
  if (!Number.isSafeInteger(downloadReward) || downloadReward < 0 || downloadReward > 10000 || !Number.isSafeInteger(purchaseReward) || purchaseReward < 0 || purchaseReward > 10000) {
    throw new Error('Crex ödülleri 0 ile 10.000 arasında tam sayı olmalı.')
  }
  const accountPurpose = String(formData.get('accountPurpose') ?? '').trim()
  const supportAddress = String(formData.get('supportAddress') ?? '').trim()
  const supportPhone = String(formData.get('supportPhone') ?? '').trim()
  const supportEmail = String(formData.get('supportEmail') ?? '').trim().toLowerCase()
  const storeAnnouncement = String(formData.get('storeAnnouncement') ?? '').trim()
  const gameRotationMinutes = Number(formData.get('gameRotationMinutes'))
  const adHourPrice = Number(formData.get('adHourPrice'))
  const storeAccent = String(formData.get('storeAccent') ?? '').trim()
  const loginMessage = String(formData.get('loginMessage') ?? '').trim()
  if (accountPurpose.length < 10 || accountPurpose.length > 500 || supportAddress.length > 180 || supportPhone.length > 40 || storeAnnouncement.length > 180 || !Number.isSafeInteger(gameRotationMinutes) || gameRotationMinutes < 1 || gameRotationMinutes > 60 || !Number.isSafeInteger(adHourPrice) || adHourPrice < 1 || adHourPrice > 1000 || !/^#[0-9a-fA-F]{6}$/.test(storeAccent) || loginMessage.length < 4 || loginMessage.length > 120) {
    throw new Error('Mağaza bilgilerini, vurgu rengini, giriş mesajını, görsel döngüsü süresini ve saatlik reklam ücretini kontrol edin.')
  }
  if (supportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail)) throw new Error('Destek e-posta adresi geçersiz.')
  const rawStoreStyle = String(formData.get('storeStyle') ?? 'hazir')
  if (!STORE_STYLE_IDS.includes(rawStoreStyle as StoreStyleId)) throw new Error('Mağaza stili seçimi geçersiz.')
  const storeStyle = normalizeStoreStyle(rawStoreStyle)
  const transitionDurationMs = Number(formData.get('transitionDurationMs'))
  const launchDurationMs = Number(formData.get('launchDurationMs'))
  if (!Number.isSafeInteger(transitionDurationMs) || transitionDurationMs < 100 || transitionDurationMs > 2000 || !Number.isSafeInteger(launchDurationMs) || launchDurationMs < 1000 || launchDurationMs > 12000) {
    throw new Error('Geçiş animasyonu 100–2000 ms, açılış ekranı 1000–12000 ms arasında tam sayı olmalı.')
  }
  const adminPortalUrl = String(formData.get('adminPortalUrl') ?? '').trim()
  if (adminPortalUrl && (!/^https:\/\/[^\s]+$/i.test(adminPortalUrl) || adminPortalUrl.length > 300)) throw new Error('Yönetici portalı adresi geçerli bir HTTPS adresi olmalı.')
  const [existingSettings] = await db.select({ storeStyle: adminSettings.storeStyle, storeStyleUpdatedAt: adminSettings.storeStyleUpdatedAt }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  const styleChanged = (existingSettings?.storeStyle ?? 'hazir') !== storeStyle
  const values = {
    requireVerifiedDevelopers: formData.get('requireVerifiedDevelopers') === 'on',
    allowAppSubmissions: formData.get('allowAppSubmissions') === 'on',
    downloadReward,
    purchaseReward,
    accountPurpose,
    supportAddress,
    supportPhone,
    supportEmail,
    storeAnnouncement: storeAnnouncement || 'BANPAN Store Go’da keşfet, kazan ve paylaş.',
    storeAccent,
    loginMessage,
    crexCardEnabled: formData.get('crexCardEnabled') === 'on',
    crexAdsEnabled: formData.get('crexAdsEnabled') === 'on',
    animationsEnabled: formData.get('animationsEnabled') === 'on',
    adHourPrice,
    gameRotationMinutes,
    storeStyle,
    storeStyleUpdatedAt: styleChanged || !existingSettings ? new Date() : existingSettings.storeStyleUpdatedAt,
    transitionDurationMs,
    launchDurationMs,
    adminPortalUrl: adminPortalUrl || DEFAULT_ADMIN_PORTAL_URL,
    updatedAt: new Date(),
  }
  await db.insert(adminSettings).values({ id: 'default', ...values }).onConflictDoUpdate({ target: adminSettings.id, set: values })
  revalidatePath('/admin')
  revalidatePath('/')
  revalidatePath('/apps')
  revalidatePath('/crex')
  revalidatePath('/sign-in')
  revalidatePath('/sign-up')
}

export async function getAccountModerationData() {
  await requireAdmin()
  const [accounts, events] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, isSuspended: user.isSuspended, isClosed: user.isClosed, banReason: user.banReason, updatedAt: user.updatedAt }).from(user).where(or(eq(user.isSuspended, true), eq(user.isClosed, true))).orderBy(desc(user.updatedAt)),
    db.select({ id: storeAccountModerationEvents.id, userId: storeAccountModerationEvents.userId, name: user.name, email: user.email, status: storeAccountModerationEvents.status, reason: storeAccountModerationEvents.reason, createdAt: storeAccountModerationEvents.createdAt }).from(storeAccountModerationEvents).leftJoin(user, eq(user.id, storeAccountModerationEvents.userId)).orderBy(desc(storeAccountModerationEvents.createdAt)).limit(200),
  ])
  return { accounts, events }
}

export async function getAdminData() {
  await requireAdmin()
  const [users, settingsRows] = await Promise.all([
    db.select({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, isSuspended: user.isSuspended, isClosed: user.isClosed, banReason: user.banReason, badge: user.badge, createdAt: user.createdAt }).from(user).orderBy(user.createdAt),
    db.select().from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
  ])
  const settings = settingsRows[0] ?? { requireVerifiedDevelopers: true, allowAppSubmissions: true, downloadReward: 2, purchaseReward: 4, accountPurpose: 'Hesaplar uygulama ve oyunları keşfetmek, Crex puanları kazanıp kullanmak ve güvenilir ürünler yayımlamak için açılır.', supportAddress: 'Türkiye', supportPhone: '', supportEmail: 'support@banpansoftware.com', storeAnnouncement: 'BANPAN Store Go’da keşfet, kazan ve paylaş.', storeAccent: '#58c8f4', loginMessage: 'Her zaman daha ileri', crexCardEnabled: true, crexAdsEnabled: true, adHourPrice: 4, animationsEnabled: true, gameRotationMinutes: 5, storeStyle: 'hazir', storeStyleUpdatedAt: new Date(), transitionDurationMs: 320, launchDurationMs: 4000, adminPortalUrl: DEFAULT_ADMIN_PORTAL_URL }
  const pendingApps = await db.select({ id: apps.id, name: apps.name, userId: apps.userId, userName: user.name, userEmail: user.email, status: apps.status, reviewStage: apps.reviewStage, reviewReason: apps.reviewReason, createdAt: apps.createdAt, category: apps.category, description: apps.description, version: apps.version, packageUrl: apps.packageUrl, packageName: apps.packageName, packageFileName: apps.packageFileName, packageFormat: apps.packageFormat, packageFormatVerified: apps.packageFormatVerified, packageSignatureVerified: apps.packageSignatureVerified, packageSha256: apps.packageSha256, packageFileType: apps.packageFileType, packageSecurityPassed: apps.packageSecurityPassed, packageSecurityReason: apps.packageSecurityReason, packageManifestPublisher: apps.packageManifestPublisher, banpanSignatureVerified: apps.banpanSignatureVerified, authenticodeStatus: apps.authenticodeStatus, screenshots: apps.screenshots, scheduledPublishAt: apps.scheduledPublishAt, metaVerifierPassed: apps.metaVerifierPassed, answers: publishRequests.answers }).from(apps).leftJoin(user, eq(user.id, apps.userId)).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(eq(apps.status, 'pending_review'))
  const [publishedApps, managedApps, pendingFonts, ads, pendingCrexPlans, adminCrexPlans] = await Promise.all([
    db.select({ id: apps.id, name: apps.name, userId: apps.userId, status: apps.status, createdAt: apps.createdAt }).from(apps).where(eq(apps.status, 'published')),
    db.select({ id: apps.id, name: apps.name, slug: apps.slug, userId: apps.userId, userName: user.name, userEmail: user.email, status: apps.status, reviewStage: apps.reviewStage, reviewReason: apps.reviewReason, createdAt: apps.createdAt, category: apps.category, version: apps.version, source: apps.source, storeHiddenUntil: apps.storeHiddenUntil, packageUrl: apps.packageUrl, packageName: apps.packageName, packageFileName: apps.packageFileName, packageFormat: apps.packageFormat, packageFormatVerified: apps.packageFormatVerified, packageSignatureVerified: apps.packageSignatureVerified, packageSha256: apps.packageSha256, packageFileType: apps.packageFileType, packageSecurityPassed: apps.packageSecurityPassed, packageSecurityReason: apps.packageSecurityReason, packageManifestPublisher: apps.packageManifestPublisher, developerId: apps.developerId, banpanSignature: apps.banpanSignature, banpanSignatureKeyId: apps.banpanSignatureKeyId, banpanSignatureVerified: apps.banpanSignatureVerified, authenticodeStatus: apps.authenticodeStatus, authenticodePublisher: apps.authenticodePublisher, authenticodeCertificateSubject: apps.authenticodeCertificateSubject, authenticodeCertificateThumbprint: apps.authenticodeCertificateThumbprint, authenticodeSignedUrl: apps.authenticodeSignedUrl, authenticodeSha256: apps.authenticodeSha256, authenticodeJobId: apps.authenticodeJobId, authenticodeSignedAt: apps.authenticodeSignedAt, answers: publishRequests.answers }).from(apps).leftJoin(user, eq(user.id, apps.userId)).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).orderBy(desc(apps.createdAt)),
    db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, name: crexFonts.name, description: crexFonts.description, fileUrl: crexFonts.fileUrl, previewUrl: crexFonts.previewUrl, productType: crexFonts.productType, price: crexFonts.price, ownerName: user.name, ownerEmail: user.email }).from(crexFonts).leftJoin(user, eq(user.id, crexFonts.ownerId)).where(eq(crexFonts.status, 'pending')),
    db.select({ id: storeAds.id, userId: storeAds.userId, userName: user.name, userEmail: user.email, title: storeAds.title, tagline: storeAds.tagline, imageUrl: storeAds.imageUrl, targetUrl: storeAds.targetUrl, hours: storeAds.hours, ratePerHour: storeAds.ratePerHour, totalCost: storeAds.totalCost, status: storeAds.status, rejectionReason: storeAds.rejectionReason, startsAt: storeAds.startsAt, endsAt: storeAds.endsAt, createdAt: storeAds.createdAt }).from(storeAds).leftJoin(user, eq(user.id, storeAds.userId)).orderBy(desc(storeAds.createdAt)).limit(100),
    db.select({ id: crexPlans.id, ownerId: crexPlans.ownerId, ownerName: user.name, name: crexPlans.name, description: crexPlans.description, price: crexPlans.price, durationDays: crexPlans.durationDays, conversationLimit: crexPlans.conversationLimit, databaseMb: crexPlans.databaseMb, serverMb: crexPlans.serverMb, familySharingEnabled: crexPlans.familySharingEnabled, familyMemberLimit: crexPlans.familyMemberLimit, rejectionReason: crexPlans.rejectionReason }).from(crexPlans).innerJoin(user, eq(user.id, crexPlans.ownerId)).where(eq(crexPlans.status, 'pending')).orderBy(desc(crexPlans.createdAt)),
    db.select({ id: crexPlans.id, name: crexPlans.name, description: crexPlans.description, price: crexPlans.price, durationDays: crexPlans.durationDays, conversationLimit: crexPlans.conversationLimit, databaseMb: crexPlans.databaseMb, serverMb: crexPlans.serverMb }).from(crexPlans).where(and(eq(crexPlans.adminManaged, true), eq(crexPlans.status, 'approved'))).orderBy(desc(crexPlans.createdAt)),
  ])
  const updates = await db.select().from(storeUpdates).orderBy(desc(storeUpdates.createdAt))
  const [developerIdentityRows, developerKeys, digitalSignatureRows, authenticodeJobRows, certificates, publishers, auditLogs, analyses] = await Promise.all([
    db.select({ userId: developerIdentities.userId, developerId: developerIdentities.developerId, publisherName: developerIdentities.publisherName, status: developerIdentities.status, verificationMethod: developerIdentities.verificationMethod, verificationDomain: developerIdentities.verificationDomain, verifiedAt: developerIdentities.verifiedAt, verifiedBy: developerIdentities.verifiedBy, createdAt: developerIdentities.createdAt, userName: user.name, userEmail: user.email, emailVerified: user.emailVerified }).from(developerIdentities).leftJoin(user, eq(user.id, developerIdentities.userId)).orderBy(desc(developerIdentities.createdAt)),
    db.select({ id: developerKeyHistory.id, userId: developerKeyHistory.userId, developerId: developerKeyHistory.developerId, fingerprint: developerKeyHistory.fingerprint, status: developerKeyHistory.status, label: developerKeyHistory.label, rotatedFromId: developerKeyHistory.rotatedFromId, createdAt: developerKeyHistory.createdAt, revokedAt: developerKeyHistory.revokedAt, userName: user.name, userEmail: user.email }).from(developerKeyHistory).leftJoin(user, eq(user.id, developerKeyHistory.userId)).orderBy(desc(developerKeyHistory.createdAt)).limit(100),
    db.select({ id: digitalSignatures.id, appId: digitalSignatures.appId, developerId: digitalSignatures.developerId, signatureType: digitalSignatures.signatureType, publisherName: digitalSignatures.publisherName, banpanKeyId: digitalSignatures.banpanKeyId, verified: digitalSignatures.verified, packageSha256: digitalSignatures.packageSha256, createdAt: digitalSignatures.createdAt, appName: apps.name }).from(digitalSignatures).leftJoin(apps, eq(apps.id, digitalSignatures.appId)).orderBy(desc(digitalSignatures.createdAt)).limit(100),
    db.select({ id: authenticodeJobs.id, appId: authenticodeJobs.appId, packageFileName: authenticodeJobs.packageFileName, fileType: authenticodeJobs.fileType, publisher: authenticodeJobs.publisher, status: authenticodeJobs.status, serviceJobId: authenticodeJobs.serviceJobId, sha256Before: authenticodeJobs.sha256Before, sha256After: authenticodeJobs.sha256After, certificateSubject: authenticodeJobs.certificateSubject, certificateThumbprint: authenticodeJobs.certificateThumbprint, timestampAuthority: authenticodeJobs.timestampAuthority, timestampedAt: authenticodeJobs.timestampedAt, verifyReport: authenticodeJobs.verifyReport, error: authenticodeJobs.error, createdBy: authenticodeJobs.createdBy, startedAt: authenticodeJobs.startedAt, completedAt: authenticodeJobs.completedAt, createdAt: authenticodeJobs.createdAt, appName: apps.name }).from(authenticodeJobs).leftJoin(apps, eq(apps.id, authenticodeJobs.appId)).orderBy(desc(authenticodeJobs.createdAt)).limit(100),
    db.select().from(signingCertificates).orderBy(desc(signingCertificates.isDefault)),
    db.select().from(publisherProfiles).orderBy(desc(publisherProfiles.type)).limit(100),
    db.select({ id: securityAuditLogs.id, actor: securityAuditLogs.actor, actorId: securityAuditLogs.actorId, action: securityAuditLogs.action, targetType: securityAuditLogs.targetType, targetId: securityAuditLogs.targetId, severity: securityAuditLogs.severity, outcome: securityAuditLogs.outcome, message: securityAuditLogs.message, createdAt: securityAuditLogs.createdAt }).from(securityAuditLogs).orderBy(desc(securityAuditLogs.createdAt)).limit(150),
    db.select({ id: packageSecurityAnalyses.id, appId: packageSecurityAnalyses.appId, packageFileName: packageSecurityAnalyses.packageFileName, detectedFileType: packageSecurityAnalyses.detectedFileType, fileSize: packageSecurityAnalyses.fileSize, sha256: packageSecurityAnalyses.sha256, passed: packageSecurityAnalyses.passed, failureReason: packageSecurityAnalyses.failureReason, manifest: packageSecurityAnalyses.manifest, checks: packageSecurityAnalyses.checks, createdAt: packageSecurityAnalyses.createdAt }).from(packageSecurityAnalyses).orderBy(desc(packageSecurityAnalyses.createdAt)).limit(40),
  ])
  const recentReviews = await db.select({ id: appReviews.id, appId: appReviews.appId, appName: apps.name, appSlug: apps.slug, userName: user.name, rating: appReviews.rating, comment: appReviews.comment, developerReply: appReviews.developerReply, createdAt: appReviews.createdAt }).from(appReviews).leftJoin(apps, eq(apps.id, appReviews.appId)).leftJoin(user, eq(user.id, appReviews.userId)).orderBy(desc(appReviews.createdAt)).limit(60)
  return { users, pendingApps, publishedApps, managedApps, pendingFonts, pendingCrexPlans, adminCrexPlans, settings, updates, ads, reviews: recentReviews, developerIdentities: developerIdentityRows, developerKeys, digitalSignatures: digitalSignatureRows, authenticodeJobs: authenticodeJobRows, certificates, publishers, auditLogs, analyses }
}

export async function adminReplyToReview(formData: FormData) {
  await requireAdmin()
  const reviewId = String(formData.get('reviewId') ?? '').trim()
  const reply = String(formData.get('reply') ?? '').trim()
  if (!reviewId || reply.length < 3 || reply.length > 1000) throw new Error('Yanıt 3–1000 karakter arasında olmalı.')
  const [review] = await db.select({ id: appReviews.id, userId: appReviews.userId, appId: appReviews.appId }).from(appReviews).where(eq(appReviews.id, reviewId)).limit(1)
  if (!review) throw new Error('Yorum bulunamadı.')
  const [app] = await db.select({ name: apps.name, slug: apps.slug }).from(apps).where(eq(apps.id, review.appId)).limit(1)
  await db.update(appReviews).set({ developerReply: reply, updatedAt: new Date() }).where(eq(appReviews.id, reviewId))
  await db.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: review.userId, senderId: 'storego-admin', kind: 'notice', title: 'Yorumuna yanıt geldi', body: `${app?.name ?? 'Uygulama'} için yorumuna mağaza ekibi yanıt verdi: ${reply.slice(0, 300)}` })
  revalidatePath('/admin')
  if (app?.slug) revalidatePath(`/apps/${app.slug}`)
}

export async function createStoreUpdate(formData: FormData) {
  await requireAdminPassword(formData)
  const version = String(formData.get('version') ?? '').trim()
  const title = String(formData.get('title') ?? '').trim()
  const releaseNotes = String(formData.get('releaseNotes') ?? '').trim()
  const packageUrl = String(formData.get('packageUrl') ?? '').trim()
  const packageFileName = String(formData.get('packageFileName') ?? '').trim()
  if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) throw new Error('Sürüm 1.2.3 biçiminde olmalı.')
  if (title.length < 2 || title.length > 120 || releaseNotes.length < 10 || releaseNotes.length > 2000) throw new Error('Başlık ve sürüm notları geçerli uzunlukta olmalı.')
  if (!packageFileName || packageFileName.length > 180 || /[\\/\u0000-\u001f]/.test(packageFileName)) throw new Error('Paket dosya adı geçersiz.')
  let url: URL
  try {
    url = new URL(packageUrl)
  } catch {
    throw new Error('Önce güncelleme paketini yükle.')
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || !url.hostname.endsWith('.public.blob.vercel-storage.com') || !url.pathname.startsWith('/store-updates/')) throw new Error('Güncelleme paketi güvenli mağaza alanına ait değil.')
  const [existing] = await db.select({ id: storeUpdates.id }).from(storeUpdates).where(eq(storeUpdates.version, version)).limit(1)
  if (existing) throw new Error('Bu sürüm numarası zaten kayıtlı.')
  const packageFormat = await verifyPackageArtifact(packageUrl, packageFileName)
  const packageSha256 = await calculatePackageSha256(packageUrl)
  await db.insert(storeUpdates).values({ id: crypto.randomUUID(), version, title, releaseNotes, packageUrl, packageFileName, packageFormat: packageFormat.format, packageSha256, status: 'certification', createdBy: 'storego-admin' })
  revalidatePath('/admin')
  revalidatePath('/updates')
  return { ok: true as const }
}

export async function publishStoreUpdate(updateId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const [update] = await db.select({ id: storeUpdates.id, packageUrl: storeUpdates.packageUrl, packageFileName: storeUpdates.packageFileName, packageFormat: storeUpdates.packageFormat, packageSha256: storeUpdates.packageSha256 }).from(storeUpdates).where(and(eq(storeUpdates.id, updateId), eq(storeUpdates.status, 'certification'))).limit(1)
  if (!update) throw new Error('Bu güncelleme sertifikasyon kuyruğunda değil.')
  const packageFormat = await verifyPackageArtifact(update.packageUrl, update.packageFileName)
  if (packageFormat.format !== update.packageFormat || await calculatePackageSha256(update.packageUrl) !== update.packageSha256) throw new Error('Paket ön işlem kaydından sonra değişmiş; yayın durduruldu.')
  const published = await db.update(storeUpdates).set({ status: 'published', rejectionReason: null, publishedAt: new Date(), updatedAt: new Date() }).where(and(eq(storeUpdates.id, updateId), eq(storeUpdates.status, 'certification'))).returning({ id: storeUpdates.id })
  if (published.length === 0) throw new Error('Güncelleme başka bir yönetici tarafından zaten işlendi.')
  revalidatePath('/admin')
  revalidatePath('/updates')
}

export async function rejectStoreUpdate(updateId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const reason = String(formData.get('reason') ?? '').trim()
  if (reason.length < 10 || reason.length > 1000) throw new Error('Ret gerekçesi 10–1000 karakter arasında olmalı.')
  const rejected = await db.update(storeUpdates).set({ status: 'rejected', rejectionReason: reason, updatedAt: new Date() }).where(and(eq(storeUpdates.id, updateId), eq(storeUpdates.status, 'certification'))).returning({ id: storeUpdates.id })
  if (rejected.length === 0) throw new Error('Güncelleme başka bir yönetici tarafından zaten işlendi.')
  revalidatePath('/admin')
}

export async function approveStoreAd(adId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const now = new Date()
  const approved = await db.transaction(async (tx) => {
    const [ad] = await tx.select({ id: storeAds.id, userId: storeAds.userId, title: storeAds.title, hours: storeAds.hours }).from(storeAds).where(and(eq(storeAds.id, adId), eq(storeAds.status, 'pending'))).limit(1)
    if (!ad) throw new Error('Bu reklam artık inceleme beklemiyor.')
    const endsAt = new Date(now.getTime() + ad.hours * 60 * 60 * 1000)
    const updated = await tx.update(storeAds).set({ status: 'approved', startsAt: now, endsAt, moderatedAt: now, rejectionReason: null, updatedAt: now }).where(and(eq(storeAds.id, adId), eq(storeAds.status, 'pending'))).returning({ id: storeAds.id })
    if (updated.length === 0) throw new Error('Reklam başka bir yönetici tarafından zaten işlendi.')
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: ad.userId, senderId: 'storego-admin', kind: 'notice', title: 'Sponsorlu reklamın onaylandı', body: `“${ad.title}” reklamı ana sayfadaki sponsorlu alanda yaklaşık ${ad.hours} saat yayında olacak.` })
    return { endsAt }
  })
  revalidatePath('/')
  revalidatePath('/advertise')
  revalidatePath('/admin')
  revalidatePath('/crex/hesap')
  return approved
}

export async function rejectStoreAd(adId: string, formData: FormData) {
  await requireAdminPassword(formData)
  const reason = String(formData.get('reason') ?? '').trim()
  if (reason.length < 5 || reason.length > 500) throw new Error('Ret gerekçesi 5–500 karakter arasında olmalı.')
  const now = new Date()
  await db.transaction(async (tx) => {
    const [ad] = await tx.select({ id: storeAds.id, userId: storeAds.userId, title: storeAds.title, totalCost: storeAds.totalCost }).from(storeAds).where(and(eq(storeAds.id, adId), eq(storeAds.status, 'pending'))).limit(1)
    if (!ad) throw new Error('Bu reklam artık inceleme beklemiyor.')
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ad.userId}))`)
    const updated = await tx.update(storeAds).set({ status: 'rejected', rejectionReason: reason, moderatedAt: now, updatedAt: now }).where(and(eq(storeAds.id, adId), eq(storeAds.status, 'pending'))).returning({ id: storeAds.id })
    if (updated.length === 0) throw new Error('Reklam başka bir yönetici tarafından zaten işlendi.')
    await tx.insert(crexLedger).values({ id: crypto.randomUUID(), userId: ad.userId, amount: ad.totalCost, reason: 'ad_refund', referenceId: ad.id })
    await tx.insert(storeNotifications).values({ id: crypto.randomUUID(), userId: ad.userId, senderId: 'storego-admin', kind: 'notice', title: 'Sponsorlu reklamın onaylanmadı', body: `“${ad.title}” reklamı yayına alınmadı. ${ad.totalCost} Crex ödemen hesabına iade edildi. Gerekçe: ${reason}` })
  })
  revalidatePath('/')
  revalidatePath('/advertise')
  revalidatePath('/admin')
  revalidatePath('/crex/hesap')
}

export async function adminCreatePublishedApp(formData: FormData) {
  await requireAdminPassword(formData)
  const name = String(formData.get('name') ?? '').trim()
  const category = String(formData.get('category') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const version = String(formData.get('version') ?? '').trim()
  const packageInput = String(formData.get('packageUrl') ?? '').trim()
  if (name.length < 2 || name.length > 80) throw new Error('Uygulama adı 2–80 karakter arasında olmalı.')
  if (category.length < 2 || category.length > 40) throw new Error('Kategori seçimi geçersiz.')
  if (description.length < 10 || description.length > 2000) throw new Error('Açıklama 10–2000 karakter arasında olmalı.')
  if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) throw new Error('Sürüm 1.2.3 biçiminde olmalı.')

  let packageUrl: string | null = null
  let packageFileName = ''
  let packageFormat = 'Yönetici yüklemesi'
  let packageName = ''
  if (packageInput) {
    let parsed: URL
    try { parsed = new URL(packageInput) } catch { throw new Error('Yönetici paketi adresi geçersiz.') }
    const extension = parsed.pathname.match(/\.(msix|zip)$/i)?.[1]?.toLowerCase()
    if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash || !parsed.hostname.endsWith('.public.blob.vercel-storage.com') || !parsed.pathname.startsWith('/packages/admin/') || !extension) {
      throw new Error('Yönetici paketi güvenli mağaza alanına yüklenmiş MSIX veya ZIP dosyası olmalı.')
    }
    packageUrl = parsed.href
    packageFileName = decodeURIComponent(parsed.pathname.split('/').pop() ?? '')
    if (!packageFileName || packageFileName.length > 180 || /[\\/\u0000-\u001f]/.test(packageFileName)) throw new Error('Paket dosya adı geçersiz.')
    packageFormat = extension === 'msix' ? 'MSIX' : 'PWA ZIP'
    packageName = packageFileName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 100) || 'admin-package'
  }

  const id = crypto.randomUUID()
  const baseSlug = name.toLocaleLowerCase('tr-TR').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'uygulama'
  const slug = `${baseSlug}-${id.slice(0, 6)}`
  const answers = {
    submissionId: `ADMIN-${id.slice(0, 8).toUpperCase()}`,
    packageName,
    packageFileName,
    packageFormat,
    packageFormatVerified: true,
    packageSignatureVerified: true,
    packageReason: 'Yönetici tarafından doğrudan mağazaya yüklendi.',
    content: description,
    privacy: 'Yönetici yüklemesi',
    permissions: '',
    support: '',
    developerName: 'BANPAN Store',
    developerLogo: '',
    reason: description,
    highlights: name,
    copyright: 'BANPAN Corporation',
    legalTerms: '',
    ageRating: '',
    policyUrl: '',
    collectedData: '',
    pricing: 'Ücretsiz',
    crexPrice: 0,
    inAppPurchases: 'Hayır',
    regions: 'Tüm ülkeler',
    previewUrl: '',
  }
  await db.transaction(async (tx) => {
    await tx.insert(apps).values({ id, userId: 'storego-admin', source: 'admin', name, slug, category, description, icon: name.slice(0, 1).toLocaleUpperCase('tr-TR'), version, packageUrl, packageName, packageFileName, packageFormat, packageFormatVerified: true, packageSignatureVerified: true, status: 'draft', reviewStage: 'security_processing' })
    await tx.insert(publishRequests).values({ id: crypto.randomUUID(), appId: id, userId: 'storego-admin', answers, status: 'approved' })
  })
  if (packageUrl) {
    try {
      await runPublishSecurityWorkflow(id, { actor: 'admin' })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Yönetici paketi güvenlik akışını geçemedi.'
      await db.update(apps).set({ reviewStage: 'security_failed', reviewReason: message, updatedAt: new Date() }).where(eq(apps.id, id))
      revalidatePath('/admin')
      throw new Error(`Uygulama güvenlik akışını geçemediği için yayınlanamadı: ${message}`)
    }
  }
  await db.update(apps).set({ status: 'published', reviewStage: 'published', reviewReason: null, updatedAt: new Date() }).where(eq(apps.id, id))
  revalidatePath('/')
  revalidatePath('/apps')
  revalidatePath('/games')
  revalidatePath('/admin')
  return { ok: true as const, id, slug }
}
