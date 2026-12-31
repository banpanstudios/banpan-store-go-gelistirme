import { and, desc, eq, gte, inArray, or, sql } from 'drizzle-orm'
import { DeveloperShell } from '@/components/developer-shell'
import { DeveloperOperationsBoard } from '@/components/developer-operations-board'
import { db } from '@/lib/db'
import { appDownloadEvents, appReviews, apps, authenticodeJobs, developerProfiles, packageSecurityAnalyses, publishRequests } from '@/lib/db/schema'
import { requireDeveloperSession } from '@/lib/developer-session'

const DAYS = 14

export default async function DeveloperOperationsPage() {
  const { user, storeHomeHref } = await requireDeveloperSession('/developer/operations')
  const [ownedApps, profiles] = await Promise.all([
    db.select({
      id: apps.id,
      name: apps.name,
      slug: apps.slug,
      version: apps.version,
      status: apps.status,
      packageUrl: apps.packageUrl,
      packageFileName: apps.packageFileName,
      packageFormat: apps.packageFormat,
      packageFormatVerified: apps.packageFormatVerified,
      packageSignatureVerified: apps.packageSignatureVerified,
      packageSecurityPassed: apps.packageSecurityPassed,
      packageSecurityReason: apps.packageSecurityReason,
      reviewReason: apps.reviewReason,
      scheduledPublishAt: apps.scheduledPublishAt,
      updatedAt: apps.updatedAt,
    }).from(apps).where(eq(apps.userId, user.id)).orderBy(desc(apps.updatedAt)),
    db.select({ displayName: developerProfiles.displayName, signingPublicKey: developerProfiles.signingPublicKey }).from(developerProfiles).where(eq(developerProfiles.userId, user.id)).limit(1),
  ])

  const appIds = ownedApps.map((app) => app.id)
  const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000)
  let downloadTotal = 0
  let recentDownloadTotal = 0
  let reviewTotal = 0
  let unansweredReviews = 0
  let averageRating = 0
  let dailyDownloads: Array<{ day: string; count: number }> = []
  let perAppDownloads: Array<{ appId: string; count: number }> = []
  let reviews: Array<{ id: string; appId: string; appName: string; rating: number; comment: string; developerReply: string | null; createdAt: Date }> = []
  let analyses: Array<{ id: string; appId: string | null; packageFileName: string; passed: boolean; failureReason: string | null; createdAt: Date }> = []
  let signingJobs: Array<{ id: string; appId: string | null; packageFileName: string; status: string; error: string | null; createdAt: Date }> = []
  let releaseRequests: Array<{ id: string; status: string; createdAt: Date }> = []

  if (appIds.length) {
    const dayExpression = sql<string>`to_char(date_trunc('day', ${appDownloadEvents.createdAt}), 'YYYY-MM-DD')`
    const [allDownloads, recentDownloads, appDownloads, dailyRows, reviewStats, reviewRows, analysisRows, jobRows, requestRows] = await Promise.all([
      db.select({ count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(inArray(appDownloadEvents.appId, appIds)),
      db.select({ count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(and(inArray(appDownloadEvents.appId, appIds), gte(appDownloadEvents.createdAt, since))),
      db.select({ appId: appDownloadEvents.appId, count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(inArray(appDownloadEvents.appId, appIds)).groupBy(appDownloadEvents.appId),
      db.select({ day: dayExpression, count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(and(inArray(appDownloadEvents.appId, appIds), gte(appDownloadEvents.createdAt, since))).groupBy(dayExpression),
      db.select({
        count: sql<number>`count(*)::int`,
        unanswered: sql<number>`count(*) filter (where ${appReviews.developerReply} is null)::int`,
        average: sql<number>`coalesce(round(avg(${appReviews.rating})::numeric, 1), 0)::float`,
      }).from(appReviews).where(inArray(appReviews.appId, appIds)),
      db.select({ id: appReviews.id, appId: appReviews.appId, appName: apps.name, rating: appReviews.rating, comment: appReviews.comment, developerReply: appReviews.developerReply, createdAt: appReviews.createdAt }).from(appReviews).innerJoin(apps, eq(appReviews.appId, apps.id)).where(and(inArray(appReviews.appId, appIds), eq(apps.userId, user.id))).orderBy(desc(appReviews.createdAt)).limit(8),
      db.select({ id: packageSecurityAnalyses.id, appId: packageSecurityAnalyses.appId, packageFileName: packageSecurityAnalyses.packageFileName, passed: packageSecurityAnalyses.passed, failureReason: packageSecurityAnalyses.failureReason, createdAt: packageSecurityAnalyses.createdAt }).from(packageSecurityAnalyses).where(or(eq(packageSecurityAnalyses.userId, user.id), inArray(packageSecurityAnalyses.appId, appIds))).orderBy(desc(packageSecurityAnalyses.createdAt)).limit(8),
      db.select({ id: authenticodeJobs.id, appId: authenticodeJobs.appId, packageFileName: authenticodeJobs.packageFileName, status: authenticodeJobs.status, error: authenticodeJobs.error, createdAt: authenticodeJobs.createdAt }).from(authenticodeJobs).where(or(eq(authenticodeJobs.userId, user.id), inArray(authenticodeJobs.appId, appIds))).orderBy(desc(authenticodeJobs.createdAt)).limit(8),
      db.select({ id: publishRequests.id, status: publishRequests.status, createdAt: publishRequests.createdAt }).from(publishRequests).where(eq(publishRequests.userId, user.id)).orderBy(desc(publishRequests.createdAt)).limit(8),
    ])

    downloadTotal = allDownloads[0]?.count ?? 0
    recentDownloadTotal = recentDownloads[0]?.count ?? 0
    perAppDownloads = appDownloads
    dailyDownloads = dailyRows
    reviewTotal = reviewStats[0]?.count ?? 0
    unansweredReviews = reviewStats[0]?.unanswered ?? 0
    averageRating = reviewStats[0]?.average ?? 0
    reviews = reviewRows
    analyses = analysisRows
    signingJobs = jobRows
    releaseRequests = requestRows
  }

  const dailyMap = new Map(dailyDownloads.map((row) => [row.day, row.count]))
  const downloadTrend = Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(Date.now() - (DAYS - 1 - index) * 24 * 60 * 60 * 1000)
    const key = date.toISOString().slice(0, 10)
    return { key, label: date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }), count: dailyMap.get(key) ?? 0 }
  })

  return (
    <DeveloperShell email={user.email} storeHomeHref={storeHomeHref} title="Operasyon masası" description="Uygulama denetimleri, geri bildirimler, yayın adımları ve güvenlik sinyalleri tek görünümde.">
      <DeveloperOperationsBoard
        apps={ownedApps}
        downloads={{ total: downloadTotal, recent: recentDownloadTotal, perApp: perAppDownloads, trend: downloadTrend }}
        reviews={{ total: reviewTotal, unanswered: unansweredReviews, average: averageRating, items: reviews }}
        analyses={analyses}
        signingJobs={signingJobs}
        releases={releaseRequests}
        readiness={{ emailVerified: Boolean(user.emailVerified), twoFactorEnabled: Boolean(user.twoFactorEnabled), profileReady: Boolean(profiles[0]?.displayName), signingKeyReady: Boolean(profiles[0]?.signingPublicKey) }}
      />
    </DeveloperShell>
  )
}
