'use server'

import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storeUpdates, userStoreUpdates } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'

export async function startStoreUpdateDownload(updateId: string) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) throw new Error('Bu hesapla güncelleme başlatılamıyor.')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup?next=%2Fupdates')
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(updateId)) throw new Error('Güncelleme kimliği geçersiz.')

  const [update] = await db.select({ id: storeUpdates.id, version: storeUpdates.version, packageUrl: storeUpdates.packageUrl, packageFileName: storeUpdates.packageFileName, packageFormat: storeUpdates.packageFormat }).from(storeUpdates).where(and(eq(storeUpdates.id, updateId), eq(storeUpdates.status, 'published'))).limit(1)
  if (!update) throw new Error('Yayımlanmış güncelleme bulunamadı.')
  let packageUrl: URL
  try {
    packageUrl = new URL(update.packageUrl)
  } catch {
    throw new Error('Güncelleme paketi adresi geçersiz.')
  }
  if (packageUrl.protocol !== 'https:' || packageUrl.port || packageUrl.username || packageUrl.password || packageUrl.search || packageUrl.hash || !packageUrl.hostname.endsWith('.public.blob.vercel-storage.com') || !packageUrl.pathname.startsWith('/store-updates/') || !/\.(msix|zip)$/i.test(update.packageFileName)) {
    throw new Error('Güncelleme paketi güvenli mağaza alanında değil.')
  }

  await db.insert(userStoreUpdates).values({ id: crypto.randomUUID(), updateId: update.id, userId: session.user.id, status: 'download_started', requestedAt: new Date() }).onConflictDoUpdate({ target: [userStoreUpdates.updateId, userStoreUpdates.userId], set: { status: 'download_started', requestedAt: new Date() } })
  revalidatePath('/updates')
  return { url: update.packageUrl, fileName: update.packageFileName, version: update.version, format: update.packageFormat }
}
