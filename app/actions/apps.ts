'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, publishRequests } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { del, put } from '@vercel/blob'

async function userId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  return session.user.id
}

export async function createApp(formData: FormData) {
  const ownerId = await userId()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.emailVerified) throw new Error('Uygulama yüklemek için yönetici tarafından doğrulanmış geliştirici hesabı gerekir.')
  const name = String(formData.get('name') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || 'Productivity')
  const version = String(formData.get('version') || '1.0.0').trim()
  const packageFile = formData.get('package')
  if (name.length < 2 || description.length < 10) throw new Error('Uygulama adı ve açıklaması gerekli.')
  if (!(packageFile instanceof File) || packageFile.size === 0) throw new Error('Gerçek uygulama paketini yükleyin.')
  if (packageFile.size > 250 * 1024 * 1024) throw new Error('Paket boyutu 250 MB altında olmalı.')
  const fileName = packageFile.name.toLowerCase()
  const allowedExtensions = ['.apk', '.exe', '.zip']
  const allowed = ['application/zip', 'application/octet-stream', 'application/x-zip-compressed', 'application/vnd.android.package-archive']
  if (!allowedExtensions.some((extension) => fileName.endsWith(extension)) && !allowed.includes(packageFile.type)) throw new Error('Sadece APK, EXE veya ZIP uygulama paketi yüklenebilir.')
  const id = crypto.randomUUID()
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id.slice(0, 6)}`
  const blob = await put(`packages/${id}/${packageFile.name.replace(/[^a-zA-Z0-9._-]/g, '-')}`, packageFile, { access: 'public', addRandomSuffix: false })
  await db.insert(apps).values({ id, userId: ownerId, name, slug, category, description, icon: name.slice(0, 1).toUpperCase(), version, packageUrl: blob.url })
  revalidatePath('/')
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

export async function submitPublishRequest(formData: FormData) {
  const ownerId = await userId()
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user?.emailVerified) throw new Error('Yayın başvurusu için doğrulanmış geliştirici hesabı gerekir.')
  const appId = String(formData.get('appId'))
  const answers = {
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
    permissions: String(formData.get('permissions') || ''),
    policyUrl: String(formData.get('policyUrl') || ''),
    collectedData: String(formData.get('collectedData') || ''),
    pricing: String(formData.get('pricing') || 'Ücretsiz'),
    inAppPurchases: String(formData.get('inAppPurchases') || 'Hayır'),
    regions: String(formData.get('regions') || 'Tüm ülkeler'),
  }
  await db.insert(publishRequests).values({ id: crypto.randomUUID(), appId, userId: ownerId, answers })
  await db.update(apps).set({ status: 'pending_review', updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  revalidatePath('/')
}
