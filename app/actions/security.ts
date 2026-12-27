'use server'

import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { apps, publisherProfiles } from '@/lib/db/schema'
import { recordAudit } from '@/lib/security/audit'
import { loadCentralSigner } from '@/lib/security/banpan-signature'
import { revokeDeveloperKey, setDeveloperTrust, updateDeveloperPublisher } from '@/lib/security/developer-registry'
import { invalidateDeveloperSignatures, runAppSecurityAudit, runPublishSecurityWorkflow, syncSigningCertificates } from '@/lib/security/workflow'
import { getSigningServiceConfig, getSigningServiceHealth } from '@/lib/security/windows-signing-client'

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

function adminPassword() {
  const password = process.env.STOREGO_ADMIN_PASSWORD
  if (!password || password.length < 12) throw new Error('Administrator credentials are not configured securely.')
  return password
}

async function assertAdminPassword(formData: FormData) {
  const value = (await cookies()).get(COOKIE_NAME)?.value
  if (!value || !secureEqual(value, adminSignature())) throw new Error('Yönetici oturumu doğrulanamadı.')
  const candidate = String(formData.get('securityPassword') ?? '')
  if (!candidate || !secureEqual(candidate, adminPassword())) throw new Error('Güvenlik parolası doğrulanamadı. İşlem yapılmadı.')
}

export async function setDeveloperVerification(formData: FormData) {
  await assertAdminPassword(formData)
  const userId = String(formData.get('userId') ?? '')
  const status = String(formData.get('status') ?? '')
  if (!userId || !['pending', 'verified', 'trusted', 'revoked'].includes(status)) throw new Error('Geliştirici doğrulama isteği geçersiz.')
  await setDeveloperTrust({ userId, status: status as 'pending' | 'verified' | 'trusted' | 'revoked', actorId: 'storego-admin' })
  revalidatePath('/admin')
  revalidatePath('/developer/settings')
}

export async function revokeDeveloperSigningKey(formData: FormData) {
  await assertAdminPassword(formData)
  const keyId = String(formData.get('keyId') ?? '')
  if (!keyId) throw new Error('Anahtar seçimi geçersiz.')
  await revokeDeveloperKey({ keyId, actor: 'admin', actorId: 'storego-admin' })
  revalidatePath('/admin')
  revalidatePath('/developer/settings')
}

export async function syncCertificatesAction(formData: FormData) {
  await assertAdminPassword(formData)
  await syncSigningCertificates('storego-admin')
  revalidatePath('/admin')
}

export async function checkSigningServiceHealthAction(formData: FormData) {
  await assertAdminPassword(formData)
  try {
    const health = await getSigningServiceHealth()
    await recordAudit({
      actor: 'admin',
      actorId: 'storego-admin',
      action: 'signing.service.health',
      targetType: 'service',
      targetId: 'windows-signing',
      outcome: health.signToolAvailable ? 'success' : 'failure',
      severity: health.status === 'ok' ? 'info' : 'warning',
      message: health.status === 'ok' ? 'Windows imzalama servisi sağlıklı.' : `Windows imzalama servisi dikkat gerektiriyor: ${health.message ?? 'sertifika veya SignTool eksik.'}`,
      detail: { ...health },
    })
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'İmzalama servisi sağlık kontrolü başarısız.'
    await recordAudit({ actor: 'admin', actorId: 'storego-admin', action: 'signing.service.health', targetType: 'service', targetId: 'windows-signing', outcome: 'failure', severity: 'error', message })
    throw cause
  }
  revalidatePath('/admin')
}

export async function retryAppSigning(formData: FormData) {
  await assertAdminPassword(formData)
  const appId = String(formData.get('appId') ?? '')
  if (!appId) throw new Error('Uygulama seçimi geçersiz.')
  await runPublishSecurityWorkflow(appId, { actor: 'admin', actorId: 'storego-admin' })
  revalidatePath('/admin')
  revalidatePath('/')
}

export async function runAppSecurityAuditAction(formData: FormData) {
  await assertAdminPassword(formData)
  const appId = String(formData.get('appId') ?? '')
  if (!appId) throw new Error('Uygulama seçimi geçersiz.')
  await runAppSecurityAudit(appId, 'storego-admin')
  revalidatePath('/admin')
}

export async function updatePublisherProfile(formData: FormData) {
  await assertAdminPassword(formData)
  const publisherId = String(formData.get('publisherId') ?? '')
  const userId = String(formData.get('userId') ?? '')
  const displayName = String(formData.get('displayName') ?? '').trim()
  const publisherDn = String(formData.get('publisherDn') ?? '').trim()
  const msixPublisher = String(formData.get('msixPublisher') ?? '').trim()
  if (displayName.length < 2 || displayName.length > 120) throw new Error('Yayıncı adı 2–120 karakter olmalı.')

  if (userId) {
    const result = await updateDeveloperPublisher({ userId, publisherName: displayName, msixPublisher, publisherDn, actorId: 'storego-admin' })
    if (result.publisherChanged) await invalidateDeveloperSignatures(userId)
  } else {
    if (!publisherId) throw new Error('Yayıncı profili seçilmedi.')
    const [row] = await db.select().from(publisherProfiles).where(eq(publisherProfiles.id, publisherId)).limit(1)
    if (!row) throw new Error('Yayıncı profili bulunamadı.')
    await db.update(publisherProfiles).set({ displayName, publisherDn, msixPublisher, updatedAt: new Date() }).where(eq(publisherProfiles.id, publisherId))
    await recordAudit({ actor: 'admin', actorId: 'storego-admin', action: 'publisher.updated', targetType: 'publisher', targetId: publisherId, message: 'BANPAN yayıncı kimliği güncellendi.' })
  }
  revalidatePath('/admin')
  revalidatePath('/')
}

export async function runSecurityAuditScan(formData: FormData) {
  await assertAdminPassword(formData)
  const allApps = await db.select({ id: apps.id, status: apps.status, packageFileType: apps.packageFileType, authenticodeStatus: apps.authenticodeStatus, banpanSignatureVerified: apps.banpanSignatureVerified, packageSecurityPassed: apps.packageSecurityPassed }).from(apps)
  const findings = {
    unsignedWindowsPackages: allApps.filter((app) => app.packageFileType === 'MSIX' && app.authenticodeStatus !== 'signed').length,
    unverifiedPublishedSignatures: allApps.filter((app) => app.status === 'published' && app.packageFileType && !app.banpanSignatureVerified).length,
    failedSecurityAnalyses: allApps.filter((app) => app.packageFileType && !app.packageSecurityPassed).length,
    centralSignerConfigured: loadCentralSigner() !== null,
    signingServiceConfigured: getSigningServiceConfig() !== null,
  }
  const critical = findings.unsignedWindowsPackages + findings.unverifiedPublishedSignatures + (findings.centralSignerConfigured ? 0 : 1) + (findings.signingServiceConfigured ? 0 : 1)
  await recordAudit({
    actor: 'admin',
    actorId: 'storego-admin',
    action: 'security.audit.scan',
    targetType: 'store',
    outcome: critical === 0 ? 'success' : 'failure',
    severity: critical === 0 ? 'info' : 'warning',
    message: critical === 0 ? 'Güvenlik taraması tamamlandı: kritik bulgu yok.' : `Güvenlik taraması tamamlandı: ${critical} bulgu bulundu.`,
    detail: findings,
  })
  revalidatePath('/admin')
}
