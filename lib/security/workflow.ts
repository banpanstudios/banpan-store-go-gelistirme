import 'server-only'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { apps, authenticodeJobs, developerKeyHistory, digitalSignatures, packageSecurityAnalyses, signingCertificates, user } from '@/lib/db/schema'
import { verifyDeveloperDigestSignature } from '@/lib/package-signing'
import { recordAudit } from './audit'
import { buildBanpanPayload, loadCentralSigner, signBanpanPayload, verifyBanpanPayload, type BanpanSignaturePayload } from './banpan-signature'
import { BANPAN_MSIX_PUBLISHER, developerKeyFingerprint, isDeveloperAuthorized } from './developer-identity'
import { ensureDeveloperIdentity, getActiveDeveloperKey } from './developer-registry'
import { analyzePackageBytes, MAX_PACKAGE_BYTES, type PackageForensicsReport } from './package-forensics'
import { sha256Hex } from './shared'
import {
  getSigningServiceConfig,
  isAllowedSignedArtifactUrl,
  listSigningServiceCertificates,
  signWindowsArtifact,
  SigningServiceError,
  verifySignedArtifact,
  type AuthenticodeVerifyReport,
} from './windows-signing-client'

export class SecurityWorkflowError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'SecurityWorkflowError'
    this.code = code
  }
}

const packageHostSuffix = '.public.blob.vercel-storage.com'

async function downloadPackageBytes(packageUrl: string) {
  let url: URL
  try {
    url = new URL(packageUrl)
  } catch {
    throw new SecurityWorkflowError('INVALID_PACKAGE_URL', 'Paket adresi geçersiz.')
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || !url.hostname.endsWith(packageHostSuffix) || !url.pathname.startsWith('/packages/')) {
    throw new SecurityWorkflowError('INVALID_PACKAGE_URL', 'Paket adresi güvenli mağaza depolamasına ait değil.')
  }
  const response = await fetch(url, { cache: 'no-store', redirect: 'error' })
  if (!response.ok || !response.body) throw new SecurityWorkflowError('PACKAGE_UNREACHABLE', 'Paket dosyası mağaza depolamasından indirilemedi.')
  const contentLength = Number(response.headers.get('content-length') ?? 0)
  if (contentLength > MAX_PACKAGE_BYTES) {
    await response.body.cancel()
    throw new SecurityWorkflowError('PACKAGE_TOO_LARGE', 'Paket boyutu 250 MB sınırını aşıyor.')
  }
  const chunks: Buffer[] = []
  const reader = response.body.getReader()
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > MAX_PACKAGE_BYTES) {
        await reader.cancel()
        throw new SecurityWorkflowError('PACKAGE_TOO_LARGE', 'Paket boyutu 250 MB sınırını aşıyor.')
      }
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks)
}

export async function resolveExpectedPublishers() {
  const expected = new Set<string>([BANPAN_MSIX_PUBLISHER])
  if (getSigningServiceConfig()) {
    try {
      const certificates = await listSigningServiceCertificates()
      for (const certificate of certificates) if (certificate.subject) expected.add(certificate.subject)
    } catch {
      // The signing service may be temporarily offline; the BANPAN publisher identity remains the expectation.
    }
  }
  return [...expected]
}

export async function runPackageSecurityAnalysis(input: { packageUrl: string; fileName: string; userId?: string | null; appId?: string | null; expectedPublishers?: string[] }) {
  const bytes = await downloadPackageBytes(input.packageUrl)
  const expectedPublishers = input.expectedPublishers ?? (await resolveExpectedPublishers())
  const report = analyzePackageBytes({ fileName: input.fileName, bytes, expectedPublishers })
  const analysisId = crypto.randomUUID()
  await db.insert(packageSecurityAnalyses).values({
    id: analysisId,
    packageUrl: input.packageUrl,
    userId: input.userId ?? null,
    appId: input.appId ?? null,
    packageFileName: input.fileName,
    detectedFileType: report.detectedFileType,
    declaredFormat: report.declaredFormat,
    fileSize: report.fileSize,
    sha256: report.sha256,
    passed: report.passed,
    failureReason: report.failureReason,
    manifest: report.manifest as Record<string, unknown>,
    checks: report.checks,
  })
  return { analysisId, report }
}

async function resolveSigningKeyForPackage(userId: string, packagePublicKey: string) {
  const fingerprint = developerKeyFingerprint(packagePublicKey)
  const active = await getActiveDeveloperKey(userId)
  if (active && active.fingerprint === fingerprint) return active
  const [historical] = await db
    .select()
    .from(developerKeyHistory)
    .where(and(eq(developerKeyHistory.userId, userId), eq(developerKeyHistory.fingerprint, fingerprint)))
    .orderBy(desc(developerKeyHistory.createdAt))
    .limit(1)
  if (historical && historical.status !== 'revoked') {
    return { id: historical.id, publicKey: historical.publicKey, fingerprint: historical.fingerprint, legacy: false }
  }
  return null
}

export async function signWithAuthenticode(input: {
  appId: string
  userId?: string | null
  packageUrl: string
  fileName: string
  fileType: 'exe' | 'dll' | 'msix'
  publisher: string
  sha256Before: string
  createdBy?: string
}) {
  const jobId = crypto.randomUUID()
  const now = new Date()
  await db.insert(authenticodeJobs).values({
    id: jobId,
    appId: input.appId,
    userId: input.userId ?? null,
    packageUrl: input.packageUrl,
    packageFileName: input.fileName,
    fileType: input.fileType,
    publisher: input.publisher,
    status: 'queued',
    sha256Before: input.sha256Before,
    attempts: 1,
    createdBy: input.createdBy ?? 'system',
    startedAt: now,
  })
  await db.update(apps).set({ authenticodeStatus: 'signing', authenticodeJobId: jobId, updatedAt: now }).where(eq(apps.id, input.appId))
  await db.update(authenticodeJobs).set({ status: 'signing' }).where(eq(authenticodeJobs.id, jobId))

  try {
    const result = await signWindowsArtifact({
      jobId,
      sourceUrl: input.packageUrl,
      fileName: input.fileName,
      fileType: input.fileType,
      publisher: input.publisher,
      sha256Before: input.sha256Before,
    })
    const completedAt = new Date()
    const timestampedAt = result.timestamp.timestampedAt ? new Date(result.timestamp.timestampedAt) : completedAt
    await db
      .update(authenticodeJobs)
      .set({
        status: 'signed',
        serviceJobId: result.serviceJobId,
        sha256After: result.sha256After,
        signedUrl: result.signedUrl,
        certificateSubject: result.certificate.subject,
        certificateThumbprint: result.certificate.thumbprint.toUpperCase(),
        certificateIssuer: result.certificate.issuer,
        timestampAuthority: result.timestamp.authority,
        timestampedAt,
        verifyReport: { ...result.verify, certificate: result.certificate, timestamp: result.timestamp } as Record<string, unknown>,
        completedAt,
      })
      .where(eq(authenticodeJobs.id, jobId))
    await db
      .update(apps)
      .set({
        authenticodeStatus: 'signed',
        authenticodePublisher: input.publisher,
        authenticodeCertificateSubject: result.certificate.subject,
        authenticodeCertificateThumbprint: result.certificate.thumbprint.toUpperCase(),
        authenticodeSignedUrl: result.signedUrl,
        authenticodeSha256: result.sha256After,
        authenticodeJobId: jobId,
        authenticodeSignedAt: completedAt,
        updatedAt: completedAt,
      })
      .where(eq(apps.id, input.appId))
    await recordAudit({
      action: 'authenticode.signed',
      targetType: 'app',
      targetId: input.appId,
      message: 'Windows paketi Authenticode imzasıyla imzalandı, RFC 3161 zaman damgası eklendi ve SignTool ile doğrulandı.',
      detail: { jobId, certificateSubject: result.certificate.subject, certificateThumbprint: result.certificate.thumbprint, sha256After: result.sha256After },
    })
    return { jobId, result }
  } catch (cause) {
    const error = cause instanceof SigningServiceError ? cause : new SigningServiceError('SIGN_FAILED', cause instanceof Error ? cause.message : 'Authenticode imzalama başarısız oldu.')
    const blocked = ['SERVICE_NOT_CONFIGURED', 'CERTIFICATE_NOT_FOUND', 'SIGNTOOL_MISSING', 'PUBLISHER_MISMATCH', 'SERVICE_OFFLINE', 'SERVICE_UNAUTHORIZED'].includes(error.code)
    const completedAt = new Date()
    await db.update(authenticodeJobs).set({ status: blocked ? 'blocked' : 'failed', error: `${error.code}: ${error.message}`, completedAt }).where(eq(authenticodeJobs.id, jobId))
    await db.update(apps).set({ authenticodeStatus: 'failed', authenticodeJobId: jobId, updatedAt: completedAt }).where(eq(apps.id, input.appId))
    await recordAudit({
      action: 'authenticode.failed',
      targetType: 'app',
      targetId: input.appId,
      severity: 'error',
      outcome: 'failure',
      message: error.message,
      detail: { jobId, code: error.code },
    })
    throw error
  }
}

export async function runPublishSecurityWorkflow(appId: string, options: { actor?: 'system' | 'admin' | 'developer'; actorId?: string | null } = {}) {
  const [app] = await db
    .select({
      id: apps.id,
      userId: apps.userId,
      source: apps.source,
      name: apps.name,
      version: apps.version,
      packageUrl: apps.packageUrl,
      packageFileName: apps.packageFileName,
      packageFormat: apps.packageFormat,
      packageSha256: apps.packageSha256,
      packageSignature: apps.packageSignature,
      packageSigningPublicKey: apps.packageSigningPublicKey,
      packageSignatureVerified: apps.packageSignatureVerified,
    })
    .from(apps)
    .where(eq(apps.id, appId))
    .limit(1)
  if (!app?.packageUrl) throw new SecurityWorkflowError('PACKAGE_MISSING', 'Güvenlik akışı için yüklenmiş paket bulunamadı.')
  const fileName = app.packageFileName || new URL(app.packageUrl).pathname.split('/').pop() || 'package'
  const isAdmin = app.source === 'admin'

  let developerId: string
  let publisherName: string
  let developerPublicKey = ''
  let developerSignature = app.packageSignature
  let developerFingerprint = ''
  const now = new Date()

  if (!isAdmin) {
    const [account] = await db.select({ emailVerified: user.emailVerified, name: user.name }).from(user).where(eq(user.id, app.userId)).limit(1)
    const identity = await ensureDeveloperIdentity(app.userId, { emailVerified: account?.emailVerified ?? false, displayName: account?.name })
    if (!isDeveloperAuthorized(identity.status)) {
      await recordAudit({ actor: options.actor ?? 'system', actorId: options.actorId ?? null, action: 'developer.authorization.denied', targetType: 'developer', targetId: identity.developerId, severity: 'warning', outcome: 'denied', message: `Yetkisiz geliştirici güvenlik akışı engellendi (${identity.status}).` })
      throw new SecurityWorkflowError('DEVELOPER_NOT_VERIFIED', 'Geliştirici kimliği doğrulanmamış veya yetkisi kaldırılmış. Güvenlik akışı durduruldu.')
    }
    if (!app.packageSignature || !app.packageSignatureVerified) {
      throw new SecurityWorkflowError('PACKAGE_SIGNATURE_INVALID', 'Paket geliştirici imzası doğrulanmadan güvenlik akışı başlatılamaz.')
    }
    const signingKey = await resolveSigningKeyForPackage(app.userId, app.packageSigningPublicKey)
    if (!signingKey) {
      throw new SecurityWorkflowError('DEVELOPER_KEY_MISMATCH', 'Paket imzası etkin veya geçerli bir geliştirici anahtarına ait değil. Güncel anahtarınla yeniden imzalayıp yükle.')
    }
    developerPublicKey = signingKey.publicKey
    developerFingerprint = signingKey.fingerprint
    developerId = identity.developerId
    publisherName = identity.publisherName
  } else {
    developerId = 'BANPAN-CORP'
    publisherName = 'BANPAN Corporation'
    developerSignature = 'BANPAN-ADMIN-DIRECT'
    developerFingerprint = 'banpan-admin'
  }

  const expectedPublishers = await resolveExpectedPublishers()
  let analysis: { analysisId: string; report: PackageForensicsReport }
  try {
    analysis = await runPackageSecurityAnalysis({ packageUrl: app.packageUrl, fileName, userId: isAdmin ? null : app.userId, appId: app.id, expectedPublishers })
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Paket güvenlik analizi tamamlanamadı.'
    await db.update(apps).set({ packageSecurityPassed: false, packageSecurityReason: message, updatedAt: new Date() }).where(eq(apps.id, app.id))
    throw cause instanceof SecurityWorkflowError ? cause : new SecurityWorkflowError('SECURITY_ANALYSIS_FAILED', message)
  }
  const report = analysis.report
  const normalizedFormat = report.detectedFileType === 'MSIX' ? 'MSIX' : report.detectedFileType === 'PWA ZIP' ? 'PWA ZIP' : app.packageFormat || report.declaredFormat
  await db
    .update(apps)
    .set({
      packageFileType: report.detectedFileType,
      packageFormat: normalizedFormat,
      packageSecurityPassed: report.passed,
      packageSecurityReason: report.failureReason,
      packageManifestPublisher: report.manifest.publisher ?? '',
      developerId,
      updatedAt: new Date(),
    })
    .where(eq(apps.id, app.id))

  if (!report.passed) {
    await recordAudit({ actor: options.actor ?? 'system', actorId: options.actorId ?? null, action: 'package.security.failed', targetType: 'app', targetId: app.id, severity: 'error', outcome: 'failure', message: report.failureReason ?? 'Paket güvenlik analizini geçemedi.', detail: { checks: report.checks.filter((check) => !check.passed), sha256: report.sha256 } })
    throw new SecurityWorkflowError('PACKAGE_SECURITY_FAILED', report.failureReason ?? 'Paket güvenlik analizini geçemedi.')
  }

  if (!isAdmin) {
    if (app.packageSha256 && report.sha256 !== app.packageSha256) {
      await recordAudit({ action: 'package.integrity.failed', targetType: 'app', targetId: app.id, severity: 'critical', outcome: 'failure', message: 'Paket SHA-256 özeti yükleme kaydıyla eşleşmiyor.' })
      throw new SecurityWorkflowError('PACKAGE_INTEGRITY_FAILED', 'Paket içeriği yükleme sırasında kaydedilen SHA-256 özetiyle eşleşmiyor. Dosya değiştirilmiş olabilir.')
    }
    try {
      verifyDeveloperDigestSignature({ expectedSha256: report.sha256, signature: app.packageSignature, publicKeyPem: developerPublicKey })
    } catch {
      throw new SecurityWorkflowError('PACKAGE_SIGNATURE_INVALID', 'Geliştirici Ed25519 imzası paket bütünlüğüyle eşleşmiyor. Paketi güncel anahtarınla yeniden imzalayıp yükle.')
    }
  }

  const signatureType = report.detectedFileType === 'MSIX' ? 'windows_authenticode' : report.detectedFileType === 'PWA ZIP' ? 'pwa_ed25519' : null
  if (!signatureType) throw new SecurityWorkflowError('UNSUPPORTED_PACKAGE', 'Yalnızca MSIX veya doğrulanmış PWA ZIP paketleri imzalanabilir.')

  const signer = loadCentralSigner()
  if (!signer) {
    await recordAudit({ action: 'banpan.signature.failed', targetType: 'app', targetId: app.id, severity: 'critical', outcome: 'failure', message: 'BANPAN merkezi imza anahtarı yapılandırılmadı (BANPAN_SIGNING_PRIVATE_KEY).' })
    throw new SecurityWorkflowError('CENTRAL_SIGNER_MISSING', 'BANPAN merkezi imza anahtarı yapılandırılmadı (BANPAN_SIGNING_PRIVATE_KEY). Merkezi anahtar olmadan paket imzalanamaz.')
  }

  const payload = buildBanpanPayload({
    signatureType,
    developerId,
    publisherName,
    packageSha256: report.sha256,
    developerKeyFingerprint: developerFingerprint,
    developerSignature,
    appName: app.name,
    appVersion: app.version,
    issuedAt: new Date().toISOString(),
  })
  const banpanSignature = signBanpanPayload(payload, signer.privateKeyPem)
  if (!verifyBanpanPayload(payload, banpanSignature, signer.publicKeyPem)) {
    await recordAudit({ action: 'banpan.signature.failed', targetType: 'app', targetId: app.id, severity: 'critical', outcome: 'failure', message: 'Merkezi BANPAN imzası kendi kendini doğrulayamadı.' })
    throw new SecurityWorkflowError('SIGNATURE_SELF_CHECK_FAILED', 'Merkezi BANPAN imzası doğrulanamadı.')
  }
  await db.insert(digitalSignatures).values({
    id: crypto.randomUUID(),
    appId: app.id,
    packageUrl: app.packageUrl,
    packageSha256: report.sha256,
    developerId,
    developerKeyFingerprint: developerFingerprint,
    developerPublicKey: developerPublicKey || developerSignature,
    developerSignature,
    signatureType,
    publisherName,
    banpanKeyId: signer.keyId,
    banpanSignature,
    metadata: { payload, banpanPublicKey: signer.publicKeyPem, banpanKeyFingerprint: signer.fingerprint } as Record<string, unknown>,
    verified: true,
    createdAt: now,
  })
  await db
    .update(apps)
    .set({ banpanSignature, banpanSignatureKeyId: signer.keyId, banpanSignatureVerified: true, updatedAt: now })
    .where(eq(apps.id, app.id))
  await recordAudit({ actor: options.actor ?? 'system', actorId: options.actorId ?? null, action: 'banpan.signature.created', targetType: 'app', targetId: app.id, message: 'BANPAN Developer Digital Signature oluşturuldu.', detail: { signatureType, keyId: signer.keyId, developerId, sha256: sha256Hex(banpanSignature) } })

  if (signatureType === 'pwa_ed25519') {
    await db.update(apps).set({ authenticodeStatus: 'not_required', authenticodeJobId: '', updatedAt: new Date() }).where(eq(apps.id, app.id))
    await recordAudit({ actor: options.actor ?? 'system', actorId: options.actorId ?? null, action: 'pwa.verification.passed', targetType: 'app', targetId: app.id, message: 'PWA paketi storego-verification.txt, web manifest, SHA-256 ve Ed25519 imza doğrulamalarından geçti.', detail: { sha256: report.sha256, developerId } })
    return { ok: true as const, signatureType, report, publisher: publisherName, jobId: null, certificate: null }
  }

  try {
    const signed = await signWithAuthenticode({
      appId: app.id,
      userId: isAdmin ? null : app.userId,
      packageUrl: app.packageUrl,
      fileName,
      fileType: 'msix',
      publisher: publisherName,
      sha256Before: report.sha256,
      createdBy: options.actor ?? 'system',
    })
    return { ok: true as const, signatureType, report, publisher: publisherName, jobId: signed.jobId, certificate: signed.result.certificate }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'Authenticode imzalama başarısız oldu.'
    await recordAudit({ actor: options.actor ?? 'system', actorId: options.actorId ?? null, action: 'publish.blocked', targetType: 'app', targetId: app.id, severity: 'error', outcome: 'failure', message: `Yayın, Authenticode imzalama başarısız olduğu için engellendi: ${message}` })
    throw cause
  }
}

export async function syncSigningCertificates(actorId?: string) {
  let certificates
  try {
    certificates = await listSigningServiceCertificates()
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'İmza sertifikaları alınamadı.'
    await recordAudit({ actor: actorId ? 'admin' : 'system', actorId: actorId ?? null, action: 'certificates.sync.failed', targetType: 'certificate', severity: 'error', outcome: 'failure', message })
    throw cause
  }
  const now = new Date()
  let activeCount = 0
  for (const certificate of certificates) {
    const notBefore = certificate.notBefore ? new Date(certificate.notBefore) : null
    const notAfter = certificate.notAfter ? new Date(certificate.notAfter) : null
    const expiringSoon = Boolean(notAfter && notAfter.getTime() < now.getTime() + 30 * 24 * 60 * 60 * 1000)
    const status = notAfter && notAfter.getTime() < now.getTime() ? 'expired' : expiringSoon ? 'expiring' : 'active'
    if (status === 'active') activeCount += 1
    const thumbprint = certificate.thumbprint.replace(/\s+/g, '').toUpperCase()
    await db
      .insert(signingCertificates)
      .values({ id: crypto.randomUUID(), label: certificate.subject.slice(0, 120), provider: certificate.provider, subject: certificate.subject, issuer: certificate.issuer, thumbprint, serialNumber: certificate.serialNumber, notBefore, notAfter, status, isDefault: certificate.isDefault, lastSyncedAt: now, updatedAt: now })
      .onConflictDoUpdate({
        target: signingCertificates.thumbprint,
        set: { provider: certificate.provider, subject: certificate.subject, issuer: certificate.issuer, serialNumber: certificate.serialNumber, notBefore, notAfter, status, isDefault: certificate.isDefault, lastSyncedAt: now, updatedAt: now },
      })
  }
  await recordAudit({ actor: actorId ? 'admin' : 'system', actorId: actorId ?? null, action: 'certificates.synced', targetType: 'certificate', message: `${certificates.length} imza sertifikası imzalama servisinden senkronize edildi.`, detail: { count: certificates.length, activeCount } })
  return { count: certificates.length, activeCount }
}

export async function verifyAppSecurityState(appId: string) {
  const [app] = await db.select().from(apps).where(eq(apps.id, appId)).limit(1)
  if (!app) return { eligible: false, legacy: false, reason: 'Uygulama bulunamadı.', certificateSubject: '', publisher: '' }
  const legacy = !app.packageFileType && !app.authenticodeStatus && !app.banpanSignature
  if (legacy) return { eligible: true, legacy: true, reason: '', certificateSubject: '', publisher: '' }
  const base = { legacy: false, certificateSubject: app.authenticodeCertificateSubject || '', publisher: app.authenticodePublisher || app.packageManifestPublisher || '' }
  if (!app.banpanSignatureVerified || !app.banpanSignature) return { ...base, eligible: false, reason: 'BANPAN dijital imzası doğrulanmadı; indirme engellendi.' }
  const [signature] = await db.select().from(digitalSignatures).where(and(eq(digitalSignatures.appId, appId), eq(digitalSignatures.verified, true))).orderBy(desc(digitalSignatures.createdAt)).limit(1)
  let banpanValid = false
  if (signature && signature.banpanSignature === app.banpanSignature && !signature.revokedAt) {
    const metadata = (signature.metadata ?? {}) as { payload?: unknown; banpanPublicKey?: unknown }
    if (metadata.payload && typeof metadata.banpanPublicKey === 'string') {
      banpanValid = verifyBanpanPayload(metadata.payload as BanpanSignaturePayload, signature.banpanSignature, metadata.banpanPublicKey)
    }
  }
  if (!banpanValid) return { ...base, eligible: false, reason: 'BANPAN dijital imza kaydı kriptografik olarak doğrulanamadı.' }

  if (app.packageFileType === 'PWA ZIP' || app.authenticodeStatus === 'not_required') {
    return { ...base, eligible: true, reason: '' }
  }
  if (app.packageFileType === 'MSIX') {
    if (app.authenticodeStatus !== 'signed' || !app.authenticodeSignedUrl || !isAllowedSignedArtifactUrl(app.authenticodeSignedUrl) || !/^[a-f0-9]{64}$/i.test(app.authenticodeSha256)) {
      return { ...base, eligible: false, reason: 'Windows Authenticode imzası tamamlanmadı veya doğrulanamadı; indirme engellendi.' }
    }
    const thumbprint = app.authenticodeCertificateThumbprint.replace(/\s+/g, '').toUpperCase()
    if (thumbprint) {
      const [certificate] = await db.select().from(signingCertificates).where(eq(signingCertificates.thumbprint, thumbprint)).limit(1)
      if (certificate && (certificate.status === 'revoked' || certificate.status === 'expired' || (certificate.notAfter && certificate.notAfter.getTime() < Date.now()))) {
        return { ...base, eligible: false, reason: 'İmza sertifikasının süresi dolmuş veya sertifika iptal edilmiş.' }
      }
    }
    return { ...base, eligible: true, reason: '' }
  }
  return { ...base, eligible: false, reason: 'Paket türü güvenlik açısından doğrulanamadı.' }
}

export async function runAppSecurityAudit(appId: string, actorId?: string) {
  const state = await verifyAppSecurityState(appId)
  const [app] = await db
    .select({ packageFileType: apps.packageFileType, authenticodeStatus: apps.authenticodeStatus, authenticodeSignedUrl: apps.authenticodeSignedUrl, authenticodeSha256: apps.authenticodeSha256 })
    .from(apps)
    .where(eq(apps.id, appId))
    .limit(1)
  let liveVerify: AuthenticodeVerifyReport | null = null
  if (state.eligible && app?.packageFileType === 'MSIX' && app.authenticodeStatus === 'signed' && app.authenticodeSignedUrl && app.authenticodeSha256 && getSigningServiceConfig()) {
    try {
      liveVerify = await verifySignedArtifact({ signedUrl: app.authenticodeSignedUrl, expectedSha256: app.authenticodeSha256 })
      if (liveVerify.status !== 'valid') {
        await db.update(apps).set({ authenticodeStatus: 'failed', updatedAt: new Date() }).where(eq(apps.id, appId))
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Canlı imza doğrulaması yapılamadı.'
      liveVerify = { status: 'invalid', message }
      await recordAudit({ actor: 'admin', actorId: actorId ?? null, action: 'app.security.live-verify.failed', targetType: 'app', targetId: appId, severity: 'error', outcome: 'failure', message })
    }
  }
  const healthy = state.eligible && liveVerify?.status !== 'invalid'
  await recordAudit({
    actor: 'admin',
    actorId: actorId ?? null,
    action: 'app.security.audit',
    targetType: 'app',
    targetId: appId,
    outcome: healthy ? 'success' : 'failure',
    severity: healthy ? 'info' : 'error',
    message: healthy ? 'Uygulama güvenlik denetimi tamamlandı.' : `Güvenlik denetimi başarısız: ${state.reason || liveVerify?.message || 'imza doğrulanamadı.'}`,
    detail: { eligible: state.eligible, liveVerify: liveVerify?.status ?? 'skipped' },
  })
  return { state, liveVerify }
}

export async function invalidateDeveloperSignatures(userId: string) {
  await db.update(apps).set({ authenticodeStatus: 'requires_resign', updatedAt: new Date() }).where(and(eq(apps.userId, userId), eq(apps.packageFileType, 'MSIX')))
}

export function getSecurityServiceStatus() {
  return {
    signingServiceConfigured: getSigningServiceConfig() !== null,
    centralSignerConfigured: loadCentralSigner() !== null,
    timestampUrl: process.env.WINDOWS_SIGNING_TIMESTAMP_URL?.trim() || 'http://timestamp.digicert.com',
    artifactHosts: (process.env.WINDOWS_SIGNING_ARTIFACT_HOSTS ?? '').split(',').map((host) => host.trim()).filter(Boolean),
  }
}
