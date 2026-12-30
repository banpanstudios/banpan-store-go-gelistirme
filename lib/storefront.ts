import { db } from '@/lib/db'
import { appDownloadEvents, appReviews, apps, developerProfiles, user } from '@/lib/db/schema'
import { and, desc, eq, lte, sql } from 'drizzle-orm'
import { deletePackageBlob, preparePublicPackage } from '@/lib/blob-packages'

export async function promoteScheduledApps() {
  const now = new Date()
  const scheduledApps = await db.select({ id: apps.id, packageUrl: apps.packageUrl }).from(apps).where(and(eq(apps.status, 'scheduled'), lte(apps.scheduledPublishAt, now)))
  for (const app of scheduledApps) {
    const publicPackage = app.packageUrl ? await preparePublicPackage(app.packageUrl) : null
    const published = await db.update(apps).set({ status: 'published', packageUrl: publicPackage?.url ?? app.packageUrl, reviewStage: 'published', updatedAt: now }).where(and(eq(apps.id, app.id), eq(apps.status, 'scheduled'), lte(apps.scheduledPublishAt, now))).returning({ id: apps.id })
    if (published.length === 0) {
      if (publicPackage?.privateSource) await deletePackageBlob(publicPackage.url)
      continue
    }
    if (publicPackage?.privateSource) await deletePackageBlob(publicPackage.privateSource).catch(() => undefined)
  }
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
