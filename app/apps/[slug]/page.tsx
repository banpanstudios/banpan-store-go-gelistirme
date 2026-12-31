import { and, desc, eq, ne, sql } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { db } from '@/lib/db'
import { appDownloadEvents, apps, crexPurchases, developerProfiles, publishRequests } from '@/lib/db/schema'
import { getReviews } from '@/app/actions/reviews'
import { auth } from '@/lib/auth'
import { AppStoreDetail } from '@/components/app-store-detail'

export default async function AppDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const rows = await db
    .select({ app: apps, request: publishRequests })
    .from(apps)
    .leftJoin(publishRequests, eq(publishRequests.appId, apps.id))
    .where(eq(apps.slug, slug))
  const row = rows[0]
  if (!row || row.app.status !== 'published') notFound()

  const details = (row.request?.answers ?? {}) as Record<string, string | number | boolean | null>
  const session = await auth.api.getSession({ headers: await headers() })
  const [reviews, downloadRows, recommendations] = await Promise.all([
    getReviews(row.app.id),
    db.select({ count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(eq(appDownloadEvents.appId, row.app.id)),
    db
      .select({ id: apps.id, slug: apps.slug, name: apps.name, category: apps.category, description: apps.description, developerLogo: developerProfiles.logoUrl })
      .from(apps)
      .leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId))
      .where(and(eq(apps.status, 'published'), ne(apps.id, row.app.id)))
      .orderBy(desc(apps.updatedAt))
      .limit(5),
  ])

  const isDeveloper = session?.user?.id === row.app.userId
  const paid = String(details.pricing ?? '') === 'Ücretli'
  const price = paid ? Number(details.crexPrice ?? 0) : 0
  const purchases = session?.user
    ? await db.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, session.user.id), eq(crexPurchases.appId, row.app.id))).limit(1)
    : []

  return (
    <AppStoreDetail
      app={row.app}
      details={details}
      screenshotsDescription={String(details.screenshotsDescription ?? '')}
      recommendations={recommendations}
      reviews={reviews}
      downloadCount={Number(downloadRows[0]?.count ?? 0)}
      isDeveloper={isDeveloper}
      isSignedIn={Boolean(session?.user)}
      isPurchased={purchases.length > 0}
      paid={paid}
      price={price}
    />
  )
}
