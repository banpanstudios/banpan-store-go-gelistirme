import { db } from '@/lib/db'
import { apps, developerProfiles, user } from '@/lib/db/schema'
import { desc, eq } from 'drizzle-orm'

export async function getPublishedStoreApps() {
  return db.select({
    id: apps.id,
    slug: apps.slug,
    name: apps.name,
    category: apps.category,
    description: apps.description,
    developerName: developerProfiles.displayName,
    accountName: user.name,
  }).from(apps)
    .leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId))
    .leftJoin(user, eq(user.id, apps.userId))
    .where(eq(apps.status, 'published'))
    .orderBy(desc(apps.createdAt))
}
