import 'server-only'
import { sendNotification, setVapidDetails } from 'web-push'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { eq, inArray } from 'drizzle-orm'

type PushNotice = { userId: string; title: string; body: string }

export async function sendPushNotices(notices: PushNotice[]) {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey || notices.length === 0) return

  setVapidDetails('mailto:support@banpansoftware.com', publicKey, privateKey)
  const userIds = [...new Set(notices.map((notice) => notice.userId))]
  const subscriptions = await db.select().from(pushSubscriptions).where(inArray(pushSubscriptions.userId, userIds))
  const noticesByUser = new Map(notices.map((notice) => [notice.userId, notice]))
  await Promise.allSettled(subscriptions.map(async (subscription) => {
    const notice = noticesByUser.get(subscription.userId)
    if (!notice) return
    try {
      await sendNotification({ endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } }, JSON.stringify({ title: notice.title, body: notice.body, url: '/' }))
    } catch (error) {
      const statusCode = typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 0
      if (statusCode === 404 || statusCode === 410) await db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, subscription.id))
    }
  }))
}
