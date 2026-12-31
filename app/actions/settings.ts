'use server'

import { createHash, createPublicKey, randomBytes } from 'node:crypto'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { developerProfiles, user, userContactDetails, userSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isAccountRestricted } from '@/lib/account-access'
import { hasValidCrexContactDetails } from '@/lib/crex-account'
import { registerDeveloperKey } from '@/lib/security/developer-registry'
import { put } from '@vercel/blob'

async function getUserId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Unauthorized')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış.')
  return session.user.id
}

export async function updateUserSettings(input: { twoFactorEnabled?: boolean; passkeysEnabled?: boolean; notificationsEnabled?: boolean; defenderEnabled?: boolean; language?: string; theme?: string; animationSpeed?: string }) {
  const userId = await getUserId()
  const current = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1)
  if (input.language && !['tr', 'en'].includes(input.language)) throw new Error('Dil seçimi geçersiz.')
  if (input.animationSpeed && !['slow', 'normal', 'fast'].includes(input.animationSpeed)) throw new Error('Animasyon hızı seçimi geçersiz.')
  if (input.theme && !['system', 'white', 'dark', 'black', 'light', 'transparent', 'login'].includes(input.theme) && !/^personal:#[0-9a-fA-F]{6}$/.test(input.theme)) throw new Error('Mağaza görünümü seçimi geçersiz.')
  const values = { userId, twoFactorEnabled: input.twoFactorEnabled ?? current[0]?.twoFactorEnabled ?? false, passkeysEnabled: input.passkeysEnabled ?? current[0]?.passkeysEnabled ?? false, notificationsEnabled: input.notificationsEnabled ?? current[0]?.notificationsEnabled ?? true, defenderEnabled: input.defenderEnabled ?? current[0]?.defenderEnabled ?? true, language: input.language ?? current[0]?.language ?? 'tr', theme: input.theme ?? current[0]?.theme ?? 'system', animationSpeed: input.animationSpeed ?? current[0]?.animationSpeed ?? 'normal', updatedAt: new Date() }
  if (current[0]) await db.update(userSettings).set(values).where(eq(userSettings.userId, userId))
  else await db.insert(userSettings).values(values)
  revalidatePath('/', 'layout')
  return values
}

export async function updateDeveloperPreferences(formData: FormData) {
  const userId = await getUserId()
  const current = await db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1)
  const values = {
    userId,
    notificationsEnabled: formData.get('notificationsEnabled') === 'on',
    defenderEnabled: formData.get('defenderEnabled') === 'on',
    language: current[0]?.language ?? 'tr',
    theme: current[0]?.theme ?? 'system',
    animationSpeed: current[0]?.animationSpeed ?? 'normal',
    twoFactorEnabled: current[0]?.twoFactorEnabled ?? false,
    passkeysEnabled: current[0]?.passkeysEnabled ?? false,
    updatedAt: new Date(),
  }
  if (current[0]) await db.update(userSettings).set(values).where(eq(userSettings.userId, userId))
  else await db.insert(userSettings).values(values)
  revalidatePath('/developer/settings')
  revalidatePath('/')
}

export async function updateDeveloperProfile(formData: FormData) {
  const userId = await getUserId()
  const displayName = String(formData.get('displayName') ?? '').trim()
  const bio = String(formData.get('bio') ?? '').trim()
  const rawWebsite = String(formData.get('website') ?? '').trim()
  if (displayName.length < 2 || displayName.length > 80) throw new Error('Geliştirici adı 2 ile 80 karakter arasında olmalı.')
  if (bio.length > 1000) throw new Error('Bu metin maxsimum 1000 karaktere izin verilir. (Türkçe karakterler harfler ve sayıları kullanın. *isteğe bağlı)')
  let website: string | null = null
  if (rawWebsite) {
    try {
      const parsed = new URL(rawWebsite)
      if (parsed.protocol !== 'https:') throw new Error()
      website = parsed.toString()
    } catch {
      throw new Error('Web sitesi geçerli bir HTTPS adresi olmalı.')
    }
  }
  await db.insert(developerProfiles).values({ userId, displayName, bio, website, updatedAt: new Date() }).onConflictDoUpdate({ target: developerProfiles.userId, set: { displayName, bio, website, updatedAt: new Date() } })
  revalidatePath('/developer/panel')
  revalidatePath('/')
}

export async function saveUserContactDetails(formData: FormData) {
  const userId = await getUserId()
  const phone = String(formData.get('phone') ?? '').trim()
  const addressLine = String(formData.get('addressLine') ?? '').trim()
  const city = String(formData.get('city') ?? '').trim()
  const country = String(formData.get('country') ?? '').trim()
  if (phone.length > 40 || addressLine.length > 180 || city.length > 100 || country.length > 100) throw new Error('İletişim bilgileri izin verilen uzunluğu aşıyor.')
  if (phone && !/^[+()\d\s.-]{6,40}$/.test(phone)) throw new Error('Telefon numarasını kontrol et.')
  const [current] = await db.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled }).from(userContactDetails).where(eq(userContactDetails.userId, userId)).limit(1)
  const crexAccountEnabled = current?.crexAccountEnabled === true && hasValidCrexContactDetails({ phone, addressLine, city, country })
  const updatedAt = new Date()
  const values = { userId, phone, addressLine, city, country, crexAccountEnabled, updatedAt }
  await db.insert(userContactDetails).values(values).onConflictDoUpdate({ target: userContactDetails.userId, set: { phone, addressLine, city, country, crexAccountEnabled, updatedAt } })
  revalidatePath('/')
  revalidatePath('/crex')
}

export async function saveDeveloperSigningPublicKey(formData: FormData) {
  const userId = await getUserId()
  const submittedKey = String(formData.get('signingPublicKey') ?? '').trim()
  if (submittedKey.length > 2048 || !submittedKey.startsWith('-----BEGIN PUBLIC KEY-----') || submittedKey.includes('PRIVATE KEY')) throw new Error('Yalnızca Ed25519 açık anahtar PEM dosyası kabul edilir.')
  let publicKeyPem: string
  try {
    const key = createPublicKey(submittedKey)
    if (key.asymmetricKeyType !== 'ed25519') throw new Error()
    publicKeyPem = key.export({ type: 'spki', format: 'pem' }).toString()
  } catch {
    throw new Error('Açık anahtar geçersiz. Geliştirici merkezinden yeni Ed25519 anahtarı üret.')
  }
  const [account] = await db.select({ emailVerified: user.emailVerified }).from(user).where(eq(user.id, userId)).limit(1)
  await registerDeveloperKey({ userId, publicKeyPem, emailVerified: account?.emailVerified ?? false })
  revalidatePath('/developer/settings')
  revalidatePath('/developer/panel')
  revalidatePath('/publish')
}

export async function updateAccountProfile(input: { name: string }) {
  const userId = await getUserId()
  if (!input || typeof input.name !== 'string') throw new Error('Ad geçersiz.')
  const name = input.name.trim()
  if (name.length < 2 || name.length > 80) throw new Error('Ad 2 ile 80 karakter arasında olmalı.')
  await db.update(user).set({ name, updatedAt: new Date() }).where(eq(user.id, userId))
  return { name }
}

export async function saveProfilePhoto(formData: FormData) {
  const userId = await getUserId()
  const file = formData.get('photo')
  if (!(file instanceof File) || file.type !== 'image/webp' || file.size < 16 || file.size > 1_000_000) throw new Error('512px’e kadar WebP fotoğraf seç; dosya 1 MB’tan küçük olmalı.')
  const bytes = new Uint8Array(await file.arrayBuffer())
  const signature = new TextDecoder().decode(bytes.slice(0, 4)) === 'RIFF' && new TextDecoder().decode(bytes.slice(8, 12)) === 'WEBP'
  if (!signature) throw new Error('Fotoğraf dosyası geçerli bir WebP değil.')
  const owner = createHash('sha256').update(userId).digest('hex')
  const blob = await put(`profile-avatars/${owner}/${randomBytes(16).toString('hex')}.webp`, file, { access: 'public', contentType: 'image/webp', addRandomSuffix: false, allowOverwrite: false })
  await db.update(user).set({ image: blob.url, updatedAt: new Date() }).where(eq(user.id, userId))
  revalidatePath('/', 'layout')
  return { image: blob.url }
}

export async function generateDeveloperAccessKey() {
  const userId = await getUserId()
  const [account] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId)).limit(1)
  const accessKey = `bpn_${randomBytes(24).toString('base64url')}`
  const accessKeyHash = createHash('sha256').update(accessKey).digest('hex')
  const now = new Date()
  await db.insert(developerProfiles).values({ userId, displayName: account?.name || 'Geliştirici', accessKeyHash, accessKeyPrefix: accessKey.slice(0, 8), accessKeyActive: true, accessKeyCreatedAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: developerProfiles.userId, set: { accessKeyHash, accessKeyPrefix: accessKey.slice(0, 8), accessKeyActive: true, accessKeyCreatedAt: now, updatedAt: now } })
  revalidatePath('/developer/settings')
  revalidatePath('/publish')
  return { ok: true as const, accessKey }
}

export async function setDeveloperAccessKeyActive(active: boolean) {
  const userId = await getUserId()
  const [profile] = await db.select({ hash: developerProfiles.accessKeyHash }).from(developerProfiles).where(eq(developerProfiles.userId, userId)).limit(1)
  if (!profile?.hash) throw new Error('Önce bir erişim anahtarı oluştur.')
  await db.update(developerProfiles).set({ accessKeyActive: active, updatedAt: new Date() }).where(eq(developerProfiles.userId, userId))
  revalidatePath('/developer/settings')
  revalidatePath('/publish')
}
