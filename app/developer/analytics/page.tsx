import Link from 'next/link'
import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { appDownloadEvents, appReviews, apps } from '@/lib/db/schema'
import { DeveloperShell } from '@/components/developer-shell'
import { requireDeveloperSession } from '@/lib/developer-session'

const DAYS = 14

export default async function DeveloperAnalyticsPage() {
  const { user, storeHomeHref } = await requireDeveloperSession('/developer/analytics')
  const ownedApps = await db.select({ id: apps.id, name: apps.name, slug: apps.slug, status: apps.status }).from(apps).where(eq(apps.userId, user.id)).orderBy(desc(apps.createdAt))
  const appIds = ownedApps.map((app) => app.id)

  const since = new Date(Date.now() - DAYS * 24 * 60 * 60 * 1000)
  const [totals, recent, daily, ratings] = appIds.length
    ? await Promise.all([
        db.select({ appId: appDownloadEvents.appId, count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(inArray(appDownloadEvents.appId, appIds)).groupBy(appDownloadEvents.appId),
        db.select({ appId: appDownloadEvents.appId, count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(and(inArray(appDownloadEvents.appId, appIds), gte(appDownloadEvents.createdAt, since))).groupBy(appDownloadEvents.appId),
        db.select({ day: sql<string>`to_char(date_trunc('day', ${appDownloadEvents.createdAt}), 'YYYY-MM-DD')`, count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(and(inArray(appDownloadEvents.appId, appIds), gte(appDownloadEvents.createdAt, since))).groupBy(sql`date_trunc('day', ${appDownloadEvents.createdAt})`),
        db.select({ appId: appReviews.appId, average: sql<number>`round(avg(${appReviews.rating})::numeric, 1)::float`, count: sql<number>`count(*)::int` }).from(appReviews).where(inArray(appReviews.appId, appIds)).groupBy(appReviews.appId),
      ])
    : [[], [], [], []]

  const totalByApp = new Map(totals.map((row) => [row.appId, row.count]))
  const recentByApp = new Map(recent.map((row) => [row.appId, row.count]))
  const ratingByApp = new Map(ratings.map((row) => [row.appId, row]))
  const dailyMap = new Map(daily.map((row) => [row.day, row.count]))

  const series = Array.from({ length: DAYS }, (_, index) => {
    const date = new Date(Date.now() - (DAYS - 1 - index) * 24 * 60 * 60 * 1000)
    const key = date.toISOString().slice(0, 10)
    return { key, label: date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }), count: dailyMap.get(key) ?? 0 }
  })
  const maxDaily = Math.max(1, ...series.map((point) => point.count))
  const totalDownloads = totals.reduce((sum, row) => sum + row.count, 0)
  const recentDownloads = recent.reduce((sum, row) => sum + row.count, 0)
  const reviewCount = ratings.reduce((sum, row) => sum + row.count, 0)
  const weightedRating = reviewCount ? ratings.reduce((sum, row) => sum + row.average * row.count, 0) / reviewCount : 0

  return (
    <DeveloperShell email={user.email} storeHomeHref={storeHomeHref} title="Analizler" description="Uygulamalarının indirme ve değerlendirme verilerini izle.">
      <section className="dev-grid dev-grid-3" aria-label="Özet metrikler">
        <div className="dev-stat"><p>Toplam indirme</p><p>{totalDownloads}</p></div>
        <div className="dev-stat"><p>Son {DAYS} gün</p><p>{recentDownloads}</p></div>
        <div className="dev-stat"><p>Ortalama puan</p><p>{reviewCount ? `${weightedRating.toFixed(1)} / 5` : 'Yok'}</p></div>
      </section>

      <section className="dev-card">
        <h2>Günlük indirmeler</h2>
        <p className="dev-sub">Son {DAYS} günde tüm uygulamalarının indirme sayısı.</p>
        <div role="img" aria-label={`Son ${DAYS} gün indirme grafiği, toplam ${recentDownloads} indirme`} className="mt-6 flex h-44 items-end gap-1.5 sm:gap-2">
          {series.map((point) => (
            <div key={point.key} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2" title={`${point.label}: ${point.count} indirme`}>
              <div className="w-full rounded-t-sm bg-[#0067c0]" style={{ height: `${Math.max(point.count ? 6 : 2, (point.count / maxDaily) * 100)}%`, opacity: point.count ? 1 : 0.25 }} />
              <span className="hidden truncate text-center text-[10px] text-[#566175] sm:block">{point.label}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="dev-card">
        <h2>Uygulama bazında</h2>
        <p className="dev-sub">{ownedApps.length ? 'Her uygulamanın indirme ve puan özeti.' : 'Henüz uygulaman yok. İlk paketini yüklediğinde veriler burada görünür.'}</p>
        {ownedApps.length > 0 ? (
          <ul className="mt-5 grid gap-2">
            {ownedApps.map((app) => {
              const rating = ratingByApp.get(app.id)
              return (
                <li key={app.id} className="dev-row">
                  <span>
                    <b className="block">{app.name}</b>
                    <small className="block text-[#566175]">{totalByApp.get(app.id) ?? 0} indirme · son {DAYS} günde {recentByApp.get(app.id) ?? 0} · {rating ? `${rating.average} puan (${rating.count} yorum)` : 'Henüz yorum yok'}</small>
                  </span>
                  {app.status === 'published' ? <Link href={`/apps/${app.slug}`} className="dev-btn dev-btn-outline">Mağazada gör</Link> : <span className="dev-badge">Yayında değil</span>}
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="mt-5"><Link href="/publish" className="dev-btn">Paket yükle</Link></div>
        )}
      </section>
    </DeveloperShell>
  )
}
