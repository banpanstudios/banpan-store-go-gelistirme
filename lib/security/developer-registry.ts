import 'server-only'
import { and, desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { developerIdentities, developerKeyHistory, developerProfiles, publisherProfiles, user, type DeveloperIdentity } from '@/lib/db/schema'
import { recordAudit } from './audit'
import { createDeveloperId, developerKeyFingerprint, isDeveloperAuthorized, VERIFICATION_MARKER_VALUE, type DeveloperStatus } from './developer-identity'
import { publicKeyFingerprint } from './shared'

export const DOMAIN_VERIFICATION_VALUE = '175069'

export async function getDeveloperIdentity(userId: string) {
  const [identity] = await db.select().from(developerIdentities).where(eq(developerIdentities.userId, userId)).limit(1)
  return identity ?? null
}

export async function ensureDeveloperIdentity(userId: string, options: { emailVerified?: boolean; displayName?: string } = {}): Promise<DeveloperIdentity> {
  const existing = await getDeveloperIdentity(userId)
  if (existing) return existing
  const [profile] = await db.select({ displayName: developerProfiles.displayName }).from(developerProfiles).where(eq(developerProfiles.userId, userId)).limit(1)
  const [account] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const displayName = (options.displayName ?? profile?.displayName ?? account?.name ?? 'Geliştirici').slice(0, 80)
  const status: DeveloperStatus = options.emailVerified ? 'verified' : 'pending'
  const now = new Date()
  const [created] = await db
    .insert(developerIdentities)
    .values({
      id: crypto.randomUUID(),
      userId,
      developerId: createDeveloperId(),
      publisherName: displayName,
      status,
      verificationMethod: 'storego-verification.txt',
      verifiedAt: status === 'verified' ? now : null,
      verifiedBy: status === 'verified' ? 'account-email-verification' : null,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning()
  if (created) return created
  const raced = await getDeveloperIdentity(userId)
  if (!raced) throw new Error('Geliştirici kimliği oluşturulamadı.')
  return raced
}

export async function getActiveDeveloperKey(userId: string) {
  const [key] = await db
    .select()
    .from(developerKeyHistory)
    .where(and(eq(developerKeyHistory.userId, userId), eq(developerKeyHistory.status, 'active')))
    .orderBy(desc(developerKeyHistory.createdAt))
    .limit(1)
  if (key) return { id: key.id, publicKey: key.publicKey, fingerprint: key.fingerprint, legacy: false }
  const [profile] = await db.select({ signingPublicKey: developerProfiles.signingPublicKey }).from(developerProfiles).where(eq(developerProfiles.userId, userId)).limit(1)
  if (profile?.signingPublicKey) {
    return { id: 'legacy', publicKey: profile.signingPublicKey, fingerprint: developerKeyFingerprint(profile.signingPublicKey), legacy: true }
  }
  return null
}

export async function registerDeveloperKey(params: { userId: string; publicKeyPem: string; label?: string; emailVerified: boolean }) {
  const identity = await ensureDeveloperIdentity(params.userId, { emailVerified: params.emailVerified })
  const fingerprint = developerKeyFingerprint(params.publicKeyPem)
  const [active] = await db
    .select()
    .from(developerKeyHistory)
    .where(and(eq(developerKeyHistory.userId, params.userId), eq(developerKeyHistory.status, 'active')))
    .orderBy(desc(developerKeyHistory.createdAt))
    .limit(1)

  if (active && active.fingerprint === fingerprint) {
    await upsertDeveloperProfileKey(params.userId, params.publicKeyPem)
    return { identity, keyId: active.id, rotated: false, rotatedFromId: active.rotatedFromId }
  }

  const newKeyId = crypto.randomUUID()
  const now = new Date()
  await db.transaction(async (tx) => {
    if (active) {
      await tx.update(developerKeyHistory).set({ status: 'rotated', revokedAt: now }).where(eq(developerKeyHistory.id, active.id))
    }
    await tx.insert(developerKeyHistory).values({
      id: newKeyId,
      userId: params.userId,
      developerId: identity.developerId,
      publicKey: params.publicKeyPem,
      fingerprint,
      label: (params.label ?? '').slice(0, 80),
      status: 'active',
      rotatedFromId: active?.id ?? null,
      createdAt: now,
    })
  })
  await upsertDeveloperProfileKey(params.userId, params.publicKeyPem)
  await recordAudit({
    actor: 'developer',
    actorId: params.userId,
    action: active ? 'developer.key.rotated' : 'developer.key.registered',
    targetType: 'developer',
    targetId: identity.developerId,
    message: active ? 'Geliştirici Ed25519 imza anahtarı döndürüldü.' : 'Geliştirici Ed25519 imza anahtarı kaydedildi.',
    detail: { fingerprint: publicKeyFingerprint(params.publicKeyPem), rotatedFrom: active?.id ?? null },
  })
  return { identity, keyId: newKeyId, rotated: Boolean(active), rotatedFromId: active?.id ?? null }
}

async function upsertDeveloperProfileKey(userId: string, publicKeyPem: string) {
  const [profile] = await db.select({ userId: developerProfiles.userId }).from(developerProfiles).where(eq(developerProfiles.userId, userId)).limit(1)
  if (profile) {
    await db.update(developerProfiles).set({ signingPublicKey: publicKeyPem, updatedAt: new Date() }).where(eq(developerProfiles.userId, userId))
    return
  }
  const [account] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  await db.insert(developerProfiles).values({ userId, displayName: account?.name ?? 'Geliştirici', signingPublicKey: publicKeyPem, updatedAt: new Date() })
}

export async function revokeDeveloperKey(params: { keyId: string; actorId?: string; actor?: 'admin' | 'system' | 'developer' }) {
  const [key] = await db.select().from(developerKeyHistory).where(eq(developerKeyHistory.id, params.keyId)).limit(1)
  if (!key) throw new Error('İmza anahtarı bulunamadı.')
  if (key.status === 'revoked') throw new Error('Bu anahtar zaten iptal edilmiş.')
  const now = new Date()
  await db.update(developerKeyHistory).set({ status: 'revoked', revokedAt: now }).where(eq(developerKeyHistory.id, params.keyId))
  const [profile] = await db.select({ signingPublicKey: developerProfiles.signingPublicKey }).from(developerProfiles).where(eq(developerProfiles.userId, key.userId)).limit(1)
  if (profile?.signingPublicKey && developerKeyFingerprint(profile.signingPublicKey) === key.fingerprint) {
    await db.update(developerProfiles).set({ signingPublicKey: null, updatedAt: now }).where(eq(developerProfiles.userId, key.userId))
  }
  await recordAudit({
    actor: params.actor ?? 'admin',
    actorId: params.actorId ?? null,
    action: 'developer.key.revoked',
    targetType: 'developer',
    targetId: key.developerId,
    severity: 'warning',
    outcome: 'success',
    message: 'Geliştirici imza anahtarı iptal edildi.',
    detail: { keyId: key.id, fingerprint: key.fingerprint },
  })
}

export async function setDeveloperTrust(params: { userId: string; status: 'verified' | 'trusted' | 'revoked' | 'pending'; actorId?: string }) {
  const identity = await ensureDeveloperIdentity(params.userId)
  const now = new Date()
  await db
    .update(developerIdentities)
    .set({
      status: params.status,
      verifiedAt: params.status === 'verified' || params.status === 'trusted' ? identity.verifiedAt ?? now : null,
      verifiedBy: params.status === 'revoked' || params.status === 'pending' ? null : params.actorId ?? 'admin',
      updatedAt: now,
    })
    .where(eq(developerIdentities.userId, params.userId))
  await recordAudit({
    actor: 'admin',
    actorId: params.actorId ?? null,
    action: 'developer.verification.updated',
    targetType: 'developer',
    targetId: identity.developerId,
    severity: params.status === 'revoked' ? 'warning' : 'info',
    message: `Geliştirici doğrulama durumu güncellendi: ${params.status}`,
    detail: { userId: params.userId, previous: identity.status, next: params.status },
  })
}

export async function updateDeveloperPublisher(params: { userId: string; publisherName: string; msixPublisher?: string; publisherDn?: string; actorId?: string }) {
  const identity = await ensureDeveloperIdentity(params.userId)
  const now = new Date()
  const publisherName = params.publisherName.trim().slice(0, 120)
  if (publisherName.length < 2) throw new Error('Yayıncı adı en az 2 karakter olmalı.')
  const msixPublisher = (params.msixPublisher ?? '').trim().slice(0, 300)
  const publisherDn = (params.publisherDn ?? '').trim().slice(0, 300)
  const previous = identity.publisherName
  await db.update(developerIdentities).set({ publisherName, updatedAt: now }).where(eq(developerIdentities.userId, params.userId))
  const [existing] = await db.select().from(publisherProfiles).where(eq(publisherProfiles.userId, params.userId)).limit(1)
  if (existing) {
    await db.update(publisherProfiles).set({ displayName: publisherName, msixPublisher, publisherDn, updatedAt: now }).where(eq(publisherProfiles.id, existing.id))
  } else {
    await db.insert(publisherProfiles).values({
      id: crypto.randomUUID(),
      slug: `developer-${identity.developerId.toLowerCase()}`,
      type: 'developer',
      userId: params.userId,
      developerId: identity.developerId,
      displayName: publisherName,
      publisherDn,
      msixPublisher,
      trusted: false,
      updatedAt: now,
    })
  }
  const publisherChanged = previous !== publisherName || (existing ? existing.msixPublisher !== msixPublisher : msixPublisher.length > 0)
  await recordAudit({
    actor: 'admin',
    actorId: params.actorId ?? null,
    action: 'publisher.updated',
    targetType: 'developer',
    targetId: identity.developerId,
    message: publisherChanged ? 'Yayıncı bilgisi değiştirildi; etkilenen paketler yeniden imzalanmalı.' : 'Yayıncı bilgisi güncellendi.',
    detail: { previous, next: publisherName },
  })
  return { identity, publisherChanged }
}

export async function verifyDeveloperDomain(userId: string, rawDomain: string) {
  const identity = await ensureDeveloperIdentity(userId)
  const domain = rawDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '')
  if (!/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))+$/.test(domain) || /^\d{1,3}(\.\d{1,3}){3}$/.test(domain) || domain.endsWith('.local') || domain.endsWith('.internal') || domain === 'localhost') {
    throw new Error('Alan adı geçerli bir genel alan adı olmalı (IP adresi ve yerel adresler kabul edilmez).')
  }
  let body = ''
  try {
    const response = await fetch(`https://${domain}/storego-verification.txt`, { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const reader = response.body?.getReader()
    if (!reader) throw new Error('Yanıt gövdesi yok')
    let total = 0
    const chunks: Uint8Array[] = []
    while (total < 2048) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = value.subarray(0, 2048 - total)
      chunks.push(chunk)
      total += chunk.length
      if (chunk.length < value.length) break
    }
    await reader.cancel()
    body = new TextDecoder().decode(Buffer.concat(chunks))
  } catch {
    await recordAudit({ actor: 'developer', actorId: userId, action: 'developer.domain.verification', targetType: 'developer', targetId: identity.developerId, outcome: 'failure', severity: 'warning', message: `Alan adı doğrulanamadı: ${domain}` })
    throw new Error(`https://${domain}/storego-verification.txt adresindeki doğrulama dosyasına ulaşılamadı.`)
  }
  const trimmed = body.trim()
  const verified = trimmed === DOMAIN_VERIFICATION_VALUE
  if (!verified) {
    await recordAudit({ actor: 'developer', actorId: userId, action: 'developer.domain.verification', targetType: 'developer', targetId: identity.developerId, outcome: 'failure', severity: 'warning', message: `Alan adı doğrulama değeri eşleşmedi: ${domain}`, detail: { domain } })
    throw new Error('storego-verification.txt içeriği beklenen doğrulama değeriyle eşleşmiyor.')
  }
  await db
    .update(developerIdentities)
    .set({
      verificationDomain: domain,
      verificationCode: DOMAIN_VERIFICATION_VALUE,
      verificationMethod: 'domain-storego-verification.txt',
      status: isDeveloperAuthorized(identity.status) ? identity.status : 'verified',
      verifiedAt: identity.verifiedAt ?? new Date(),
      verifiedBy: identity.verifiedBy ?? 'domain-verification',
      updatedAt: new Date(),
    })
    .where(eq(developerIdentities.userId, userId))
  await recordAudit({ actor: 'developer', actorId: userId, action: 'developer.domain.verification', targetType: 'developer', targetId: identity.developerId, outcome: 'success', message: `Alan adı doğrulandı: ${domain}`, detail: { domain } })
  return { verified: true, domain }
}

export async function getDeveloperSecurityOverview(userId: string) {
  const [identity, keys, publisher] = await Promise.all([
    getDeveloperIdentity(userId),
    db.select().from(developerKeyHistory).where(eq(developerKeyHistory.userId, userId)).orderBy(desc(developerKeyHistory.createdAt)),
    db.select().from(publisherProfiles).where(eq(publisherProfiles.userId, userId)).limit(1),
  ])
  return { identity, keys, publisher: publisher[0] ?? null }
}
