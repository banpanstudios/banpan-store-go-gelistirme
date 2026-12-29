import { db } from '@/lib/db'
import { appDownloadEvents, appReviews, apps, developerProfiles, user } from '@/lib/db/schema'
import { and, desc, eq, lte, sql } from 'drizzle-orm'

export async function promoteScheduledApps() {
  await db.update(apps).set({ status: 'published', reviewStage: 'published', updatedAt: new Date() }).where(and(eq(apps.status, 'scheduled'), lte(apps.scheduledPublishAt, new Date())))
}

export async function getPublishedStoreApps() {
  await promoteScheduledApps()
  return db.select({
    id: apps.id,
    slug: apps.slug,
    name: apps.name,
    category: apps.category,
    description: apps.description,
    developerName: developerProfiles.displayName,
    accountName: user.name,
    downloadCount: sql<number>`(select count(*)::int from ${appDownloadEvents} where ${appDownloadEvents.appId} = ${apps.id})`,
    reviewCount: sql<number>`(select count(*)::int from ${appReviews} where ${appReviews.appId} = ${apps.id})`,
  }).from(apps)
    .leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId))
    .leftJoin(user, eq(user.id, apps.userId))
    .where(eq(apps.status, 'published'))
    .orderBy(desc(apps.createdAt))
}
