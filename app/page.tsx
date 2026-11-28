import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, developerProfiles, publishRequests, userSettings } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { desc, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { StoreDashboard } from '@/components/store-dashboard'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  const settings = await db.select().from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1)
  const ownedApps = await db.select({ id: apps.id, name: apps.name, category: apps.category, description: apps.description, status: apps.status, packageUrl: apps.packageUrl }).from(apps).where(eq(apps.userId, session.user.id)).orderBy(desc(apps.createdAt))
  const publishedRows = await db.select({ id: apps.id, slug: apps.slug, userId: apps.userId, name: apps.name, category: apps.category, description: apps.description, packageUrl: apps.packageUrl, version: apps.version, answers: publishRequests.answers, profileName: developerProfiles.displayName, profileBio: developerProfiles.bio, profileWebsite: developerProfiles.website, profileLogo: developerProfiles.logoUrl }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId)).where(eq(apps.status, 'published')).orderBy(desc(apps.createdAt))
  const publishedApps = publishedRows.map((row) => ({ ...row, developerName: row.profileName ?? (typeof row.answers === 'object' && row.answers && 'developerName' in row.answers ? String(row.answers.developerName) : 'BANPAN Software'), developerLogo: row.profileLogo ?? (typeof row.answers === 'object' && row.answers && 'developerLogo' in row.answers ? String(row.answers.developerLogo) : ''), developerBio: row.profileBio ?? '', developerWebsite: row.profileWebsite, reason: typeof row.answers === 'object' && row.answers && 'reason' in row.answers ? String(row.answers.reason) : row.description, highlights: typeof row.answers === 'object' && row.answers && 'highlights' in row.answers ? String(row.answers.highlights) : '' }))
  return <StoreDashboard user={{ id: session.user.id, name: session.user.name, email: session.user.email }} apps={ownedApps} publishedApps={publishedApps} initialSettings={settings[0] ?? null} />
}
