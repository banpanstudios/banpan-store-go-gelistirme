'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { appReviews, apps } from '@/lib/db/schema'
import { eq, desc } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { isAccountRestricted } from '@/lib/account-access'

async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açmanız gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Hesap askıya alınmış veya kapatılmış.')
  return session.user
}

export async function addReview(formData: FormData) {
  const user = await getUser()
  const appId = String(formData.get('appId') || '')
  const rating = Number(formData.get('rating') || 0)
  const comment = String(formData.get('comment') || '').trim()
  if (!appId || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length < 3) throw new Error('1-5 arası puan ve en az 3 karakter yorum gerekli.')
  await db.insert(appReviews).values({ id: crypto.randomUUID(), appId, userId: user.id, rating, comment })
  revalidatePath(`/apps/${String(formData.get('slug') || '')}`)
}

export async function replyToReview(formData: FormData) {
  const user = await getUser()
  const reviewId = String(formData.get('reviewId') || '')
  const reply = String(formData.get('reply') || '').trim()
  if (!reviewId || reply.length < 3) throw new Error('Yanıt yazın.')
  const reviews = await db.select().from(appReviews).where(eq(appReviews.id, reviewId))
  if (!reviews[0]) throw new Error('Yorum bulunamadı.')
  const [app] = await db.select({ userId: apps.userId, slug: apps.slug }).from(apps).where(eq(apps.id, reviews[0].appId)).limit(1)
  if (!app || app.userId !== user.id) throw new Error('Yalnızca uygulamanın geliştiricisi yorumlara yanıt verebilir.')
  await db.update(appReviews).set({ developerReply: reply.slice(0, 1000), updatedAt: new Date() }).where(eq(appReviews.id, reviewId))
  revalidatePath(`/apps/${app.slug}`)
}

export async function getReviews(appId: string) {
  return db.select().from(appReviews).where(eq(appReviews.appId, appId)).orderBy(desc(appReviews.createdAt))
}
