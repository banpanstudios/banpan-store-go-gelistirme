import { db } from '@/lib/db'
import { appDownloadEvents, appReviews, apps, developerProfiles, user } from '@/lib/db/schema'
import { desc, eq, sql } from 'drizzle-orm'

export async function getPublishedStoreApps() {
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
