import Link from 'next/link'
import { Activity, AlertTriangle, ArrowDownToLine, ArrowRight, BadgeCheck, CheckCircle2, CircleAlert, ClipboardCheck, FileSearch, MessageSquareText, PackageCheck, TriangleAlert } from 'lucide-react'
import { DeveloperReviewReplyForm } from '@/components/developer-review-reply-form'

type AppItem = {
  id: string
  name: string
  slug: string
  version: string
  status: string
  packageUrl: string | null
  packageFileName: string
  packageFormat: string
  packageFormatVerified: boolean
  packageSignatureVerified: boolean
  packageSecurityPassed: boolean
  packageSecurityReason: string | null
  reviewReason: string | null
  scheduledPublishAt: Date | null
  updatedAt: Date
}

type ReviewItem = { id: string; appId: string; appName: string; rating: number; comment: string; developerReply: string | null; createdAt: Date }
type AnalysisItem = { id: string; appId: string | null; packageFileName: string; passed: boolean; failureReason: string | null; createdAt: Date }
type SigningJob = { id: string; appId: string | null; packageFileName: string; status: string; error: string | null; createdAt: Date }
type ReleaseRequest = { id: string; status: string; createdAt: Date }
type TimelineItem = { id: string; title: string; detail: string; createdAt: Date; kind: 'info' | 'warning' | 'error' }

type Props = {
  apps: AppItem[]
  downloads: { total: number; recent: number; perApp: Array<{ appId: string; count: number }>; trend: Array<{ key: string; label: string; count: number }> }
  reviews: { total: number; unanswered: number; average: number; items: ReviewItem[] }
  analyses: AnalysisItem[]
  signingJobs: SigningJob[]
  releases: ReleaseRequest[]
  readiness: { emailVerified: boolean; twoFactorEnabled: boolean; profileReady: boolean; signingKeyReady: boolean }
}

const statusText = (status: string) => ({
  pending_review: 'Denetimde', published: 'Yayında', rejected: 'Düzeltme gerekli', approved_waiting: 'Yayın bekliyor', scheduled: 'Zamanlandı', draft: 'Taslak',
}[status] ?? status)

const dateText = (date: Date) => new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)

export function DeveloperOperationsBoard({ apps, downloads, reviews, analyses, signingJobs, releases, readiness }: Props) {
  const appById = new Map(apps.map((app) => [app.id, app]))
  const downloadByApp = new Map(downloads.perApp.map((row) => [row.appId, row.count]))
  const maxDaily = Math.max(1, ...downloads.trend.map((point) => point.count))

  const errors: Array<{ title: string; detail: string; appName: string; href: string }> = [
    ...analyses.filter((analysis) => !analysis.passed).map((analysis) => ({
      title: 'Paket denetimi başarısız',
      detail: analysis.failureReason || analysis.packageFileName,
      appName: appById.get(analysis.appId ?? '')?.name ?? 'Uygulama',
      href: analysis.appId ? `/publish?appId=${analysis.appId}` : '/developer/apps',
    })),
    ...signingJobs.filter((job) => job.status === 'failed' || job.status === 'blocked').map((job) => ({
      title: job.status === 'blocked' ? 'İmzalama işlemi engellendi' : 'İmzalama işlemi başarısız',
      detail: job.error || job.packageFileName,
      appName: appById.get(job.appId ?? '')?.name ?? 'Paket',
      href: job.appId ? `/publish?appId=${job.appId}` : '/developer/settings',
    })),
    ...apps.filter((app) => app.status === 'rejected').map((app) => ({
      title: 'Yayın incelemesinde düzeltme istendi',
      detail: app.reviewReason || 'İnceleme notlarını kontrol edip paketi güncelle.',
      appName: app.name,
      href: `/publish?appId=${app.id}`,
    })),
  ]

  const warnings = apps.flatMap((app) => {
    if (!app.packageUrl) return []
    const items = []
    if (!app.packageFormatVerified) items.push({ title: 'Paket biçimi doğrulanmadı', appName: app.name, href: `/publish?appId=${app.id}` })
    if (!app.packageSignatureVerified) items.push({ title: 'Geliştirici imzası bekleniyor', appName: app.name, href: '/developer/settings' })
    if (!app.packageSecurityPassed && app.status !== 'rejected') items.push({ title: 'Güvenlik kontrolü tamamlanmadı', appName: app.name, href: `/publish?appId=${app.id}` })
    return items
  })

  const requiredActions = apps.flatMap((app) => {
    if (app.status === 'rejected') return [{ id: `rejected-${app.id}`, title: `${app.name}: inceleme notlarını ele al`, detail: app.reviewReason || 'Paketi güncelle ve yeniden gönder.', href: `/publish?appId=${app.id}` }]
    if (app.status === 'approved_waiting') return [{ id: `publish-${app.id}`, title: `${app.name}: yayına al`, detail: 'Onaylandı; uygulama mağazada henüz yayımlanmadı.', href: '/developer/apps' }]
    if (app.packageUrl && !app.packageSecurityPassed) return [{ id: `security-${app.id}`, title: `${app.name}: güvenlik denetimini tamamla`, detail: app.packageSecurityReason || 'Paket kontrollerini gözden geçir.', href: `/publish?appId=${app.id}` }]
    if (app.packageUrl && !app.packageSignatureVerified) return [{ id: `sign-${app.id}`, title: `${app.name}: geliştirici imzasını doğrula`, detail: 'Yayın güveni için imza ayarlarını kontrol et.', href: '/developer/settings' }]
    if (!app.packageUrl && app.status === 'draft') return [{ id: `package-${app.id}`, title: `${app.name}: uygulama paketini yükle`, detail: 'Paket yüklemesi olmadan denetim başlatılamaz.', href: `/publish?appId=${app.id}` }]
    return []
  }).slice(0, 6)

  const timeline: TimelineItem[] = [
    ...analyses.map((analysis) => ({ id: `audit-${analysis.id}`, title: analysis.passed ? 'Paket denetimi geçti' : 'Paket denetimi hata verdi', detail: `${appById.get(analysis.appId ?? '')?.name ?? 'Uygulama'} · ${analysis.packageFileName}`, createdAt: analysis.createdAt, kind: analysis.passed ? 'info' as const : 'error' as const })),
    ...signingJobs.map((job) => ({ id: `sign-${job.id}`, title: `İmzalama: ${job.status}`, detail: `${appById.get(job.appId ?? '')?.name ?? 'Paket'} · ${job.packageFileName}`, createdAt: job.createdAt, kind: job.status === 'failed' || job.status === 'blocked' ? 'error' as const : 'info' as const })),
    ...releases.map((release) => ({ id: `release-${release.id}`, title: `Yayın isteği: ${release.status}`, detail: 'Uygulama yayın akışı', createdAt: release.createdAt, kind: release.status === 'rejected' ? 'warning' as const : 'info' as const })),
    ...reviews.items.slice(0, 4).map((review) => ({ id: `review-${review.id}`, title: 'Yeni kullanıcı yorumu', detail: `${review.appName} · ${review.rating}/5 yıldız`, createdAt: review.createdAt, kind: 'info' as const })),
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 6)

  const readinessItems = [
    { label: 'E-posta doğrulaması', complete: readiness.emailVerified, href: '/developer/settings' },
    { label: 'İki adımlı doğrulama', complete: readiness.twoFactorEnabled, href: '/developer/settings' },
    { label: 'Geliştirici profili', complete: readiness.profileReady, href: '/developer/panel' },
    { label: 'İmzalama anahtarı', complete: readiness.signingKeyReady, href: '/developer/settings' },
  ]
  const readyCount = readinessItems.filter((item) => item.complete).length

  return (
    <div className="font-sans">
      <nav aria-label="Operasyon bölümleri" className="flex flex-wrap gap-2">
        {[
          ['#actions', 'Gerekli işlemler'], ['#audits', 'Denetimler'], ['#feedback', 'Yorumlar'], ['#downloads', 'İndirmeler'], ['#releases', 'Yayın akışı'],
        ].map(([href, label]) => <a key={href} href={href} className="dev-btn dev-btn-outline min-h-10">{label}</a>)}
      </nav>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3 xl:grid-cols-4" aria-label="Operasyon özeti">
        <article className="dev-stat"><p>Toplam indirme</p><p>{downloads.total.toLocaleString('tr-TR')}</p><span className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><ArrowDownToLine className="size-4" aria-hidden="true" />Son 14 gün: {downloads.recent.toLocaleString('tr-TR')}</span></article>
        <article className="dev-stat"><p>Yanıt bekleyen yorum</p><p>{reviews.unanswered}</p><span className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><MessageSquareText className="size-4" aria-hidden="true" />{reviews.total} toplam yorum</span></article>
        <article className="dev-stat"><p>Hata / engel</p><p>{errors.length}</p><span className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><CircleAlert className="size-4" aria-hidden="true" />{warnings.length} uyarı</span></article>
        <article className="dev-stat"><p>Gerekli işlemler</p><p>{requiredActions.length}</p><span className="mt-2 inline-flex items-center gap-2 text-xs text-muted-foreground"><ClipboardCheck className="size-4" aria-hidden="true" />{apps.length} uygulama izleniyor</span></article>
      </section>

      <section id="actions" className="dev-card scroll-mt-6" aria-labelledby="actions-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2 id="actions-heading">Gerekli işlemler</h2><p className="dev-sub">Yayına giden yolda çözüm bekleyen adımlar.</p></div>
          <span className="dev-badge">{requiredActions.length} açık</span>
        </div>
        {requiredActions.length ? <ul className="mt-5 grid gap-3">{requiredActions.map((action) => <li key={action.id} className="dev-row"><span className="min-w-0"><b className="block text-sm text-foreground">{action.title}</b><small className="mt-1 block text-sm leading-6 text-muted-foreground">{action.detail}</small></span><Link href={action.href} className="dev-btn dev-btn-outline min-h-10 shrink-0">İşleme git <ArrowRight className="ml-2 size-4" aria-hidden="true" /></Link></li>)}</ul> : <p className="mt-5 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">Şu anda açık bir işlem yok. Yeni denetimler burada listelenir.</p>}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section id="audits" className="dev-card scroll-mt-6" aria-labelledby="audits-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="audits-heading">Uygulama denetimleri</h2><p className="dev-sub">Paket biçimi, imza ve güvenlik doğrulama durumu.</p></div><FileSearch className="size-5 text-primary" aria-hidden="true" /></div>
          {apps.length ? <ul className="mt-5 grid gap-3">{apps.map((app) => <li key={app.id} className="rounded-md border border-border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><b className="text-sm text-foreground">{app.name}</b><p className="mt-1 text-xs text-muted-foreground">Sürüm {app.version} · {app.packageFileName || 'Paket yüklenmedi'}</p></div><span className="dev-badge">{statusText(app.status)}</span></div>
            <div className="mt-4 flex flex-wrap gap-2 text-xs">
              <AuditPill ok={app.packageFormatVerified} label="Biçim" />
              <AuditPill ok={app.packageSecurityPassed} label="Güvenlik" />
              <AuditPill ok={app.packageSignatureVerified} label="İmza" />
            </div>
            {app.status === 'rejected' && app.reviewReason && <p className="mt-3 text-sm text-destructive">İnceleme notu: {app.reviewReason}</p>}
          </li>)}</ul> : <EmptyMessage text="Henüz denetlenecek uygulama yok." href="/publish" action="İlk uygulamanı ekle" />}
        </section>

        <section className="dev-card" aria-labelledby="alerts-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="alerts-heading">Hatalar ve uyarılar</h2><p className="dev-sub">Başarısız kontroller ve müdahale gerektiren sinyaller.</p></div><TriangleAlert className="size-5 text-destructive" aria-hidden="true" /></div>
          <div className="mt-5 grid gap-5">
            <AlertList title="Hatalar" items={errors.map((item, index) => ({ id: `error-${index}`, title: item.title, detail: `${item.appName} · ${item.detail}`, href: item.href }))} tone="error" empty="Kayıtlı denetim hatası yok." />
            <AlertList title="Uyarılar" items={warnings.map((item, index) => ({ id: `warning-${index}`, title: item.title, detail: item.appName, href: item.href }))} tone="warning" empty="Açık paket uyarısı yok." />
          </div>
        </section>
      </div>

      <section id="feedback" className="dev-card scroll-mt-6" aria-labelledby="feedback-heading">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><h2 id="feedback-heading">Yorumlar ve yanıtlar</h2><p className="dev-sub">Son değerlendirmeleri gör, kullanıcı geri bildirimini yanıtla.</p></div><div className="dev-badge">Ortalama {reviews.total ? `${reviews.average.toFixed(1)} / 5` : 'henüz puan yok'}</div></div>
        {reviews.items.length ? <ul className="mt-5 grid gap-3">{reviews.items.map((review) => <li key={review.id} className="rounded-md border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><b className="text-sm text-foreground">{review.appName}</b><p className="mt-1 text-xs text-muted-foreground">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} · {dateText(review.createdAt)}</p></div><span className="dev-badge">{review.developerReply ? 'Yanıtlandı' : 'Yanıt bekliyor'}</span></div>
          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-foreground">{review.comment}</p>
          <DeveloperReviewReplyForm reviewId={review.id} initialReply={review.developerReply ?? ''} />
        </li>)}</ul> : <p className="mt-5 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">Uygulamalarına henüz yorum gelmedi.</p>}
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        <section id="downloads" className="dev-card scroll-mt-6" aria-labelledby="downloads-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="downloads-heading">İndirmeler · son 14 gün</h2><p className="dev-sub">Günlük indirme hareketi ve uygulama karşılaştırması.</p></div><ArrowDownToLine className="size-5 text-primary" aria-hidden="true" /></div>
          <div role="img" aria-label={`Son 14 gün indirme grafiği, ${downloads.recent} indirme`} className="mt-6 flex h-44 items-end gap-1.5 sm:gap-2">
            {downloads.trend.map((point) => <div key={point.key} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2" title={`${point.label}: ${point.count} indirme`}><div className="w-full rounded-t-sm bg-primary" style={{ height: `${Math.max(point.count ? 6 : 2, (point.count / maxDaily) * 100)}%`, opacity: point.count ? 1 : 0.24 }} /><span className="hidden truncate text-center text-[10px] text-muted-foreground sm:block">{point.label}</span></div>)}
          </div>
          {apps.length ? <ul className="mt-5 grid gap-2">{apps.slice(0, 5).map((app) => <li key={app.id} className="flex items-center justify-between gap-4 border-t border-border pt-3 text-sm"><span className="truncate text-foreground">{app.name}</span><b className="shrink-0 tabular-nums text-muted-foreground">{(downloadByApp.get(app.id) ?? 0).toLocaleString('tr-TR')}</b></li>)}</ul> : <p className="mt-4 text-sm text-muted-foreground">İndirme verisi, ilk uygulaman yayımlandıktan sonra görünür.</p>}
          <Link href="/developer/analytics" className="mt-5 inline-flex items-center text-sm font-bold text-primary hover:underline">Ayrıntılı analizler <ArrowRight className="ml-2 size-4" aria-hidden="true" /></Link>
        </section>

        <section id="releases" className="dev-card scroll-mt-6" aria-labelledby="releases-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="releases-heading">Yayın akışı</h2><p className="dev-sub">Bekleyen başvurular, zamanlananlar ve son yayın adımları.</p></div><PackageCheck className="size-5 text-primary" aria-hidden="true" /></div>
          <ul className="mt-5 grid gap-3">
            {apps.filter((app) => ['pending_review', 'approved_waiting', 'scheduled'].includes(app.status)).slice(0, 5).map((app) => <li key={app.id} className="dev-row"><span><b className="block text-sm text-foreground">{app.name}</b><small className="mt-1 block text-xs text-muted-foreground">{app.scheduledPublishAt ? `Yayın zamanı: ${dateText(app.scheduledPublishAt)}` : `Sürüm ${app.version}`}</small></span><span className="dev-badge">{statusText(app.status)}</span></li>)}
            {releases.slice(0, 3).map((release) => <li key={release.id} className="dev-row"><span><b className="block text-sm text-foreground">Yayın talebi</b><small className="mt-1 block text-xs text-muted-foreground">{dateText(release.createdAt)}</small></span><span className="dev-badge">{release.status}</span></li>)}
            {!apps.some((app) => ['pending_review', 'approved_waiting', 'scheduled'].includes(app.status)) && releases.length === 0 && <li className="rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">Bekleyen yayın adımı yok.</li>}
          </ul>
          <Link href="/developer/apps" className="mt-5 inline-flex items-center text-sm font-bold text-primary hover:underline">Tüm uygulamalar <ArrowRight className="ml-2 size-4" aria-hidden="true" /></Link>
        </section>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <section className="dev-card" aria-labelledby="readiness-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="readiness-heading">Geliştirici hazırlık kontrolü</h2><p className="dev-sub">Mağaza yayıncısı hesabını güçlendiren dört kontrol.</p></div><BadgeCheck className="size-5 text-primary" aria-hidden="true" /></div>
          <div className="mt-5 flex items-center justify-between gap-3 rounded-md bg-muted/50 px-4 py-3"><span className="text-sm font-bold text-foreground">Hazır adımlar</span><span className="text-sm font-extrabold tabular-nums text-primary">{readyCount} / {readinessItems.length}</span></div>
          <ul className="mt-3 grid gap-2">{readinessItems.map((item) => <li key={item.label} className="flex items-center justify-between gap-3 rounded-md border border-border px-4 py-3"><span className="flex items-center gap-3 text-sm text-foreground">{item.complete ? <CheckCircle2 className="size-4 text-primary" aria-hidden="true" /> : <AlertTriangle className="size-4 text-muted-foreground" aria-hidden="true" />}{item.label}</span>{!item.complete && <Link href={item.href} className="text-xs font-bold text-primary hover:underline">Tamamla</Link>}</li>)}</ul>
        </section>

        <section className="dev-card" aria-labelledby="timeline-heading">
          <div className="flex items-start justify-between gap-4"><div><h2 id="timeline-heading">Son işlemler</h2><p className="dev-sub">Denetim, imzalama, yayın ve yorum hareketlerinin özeti.</p></div><Activity className="size-5 text-primary" aria-hidden="true" /></div>
          {timeline.length ? <ol className="mt-5 grid gap-0">{timeline.map((item) => <li key={item.id} className="flex gap-3 border-l border-border pb-4 pl-4 last:pb-0"><span className={`mt-1 size-2.5 shrink-0 rounded-full ${item.kind === 'error' ? 'bg-destructive' : item.kind === 'warning' ? 'bg-foreground/45' : 'bg-primary'}`} aria-hidden="true" /><div className="min-w-0"><p className="text-sm font-bold text-foreground">{item.title}</p><p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p><time className="mt-1 block text-[11px] text-muted-foreground">{dateText(item.createdAt)}</time></div></li>)}</ol> : <p className="mt-5 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground">Henüz işlem geçmişi oluşmadı.</p>}
        </section>
      </div>
    </div>
  )
}

function AuditPill({ ok, label }: { ok: boolean; label: string }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-semibold ${ok ? 'border-primary/20 bg-primary/5 text-primary' : 'border-border bg-muted/50 text-muted-foreground'}`}><span aria-hidden="true">{ok ? '✓' : '—'}</span>{label}: {ok ? 'geçti' : 'bekliyor'}</span>
}

function AlertList({ title, items, tone, empty }: { title: string; items: Array<{ id: string; title: string; detail: string; href: string }>; tone: 'error' | 'warning'; empty: string }) {
  return <div><h3 className={`flex items-center gap-2 text-sm font-bold ${tone === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}>{tone === 'error' ? <CircleAlert className="size-4" aria-hidden="true" /> : <AlertTriangle className="size-4" aria-hidden="true" />}{title} <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{items.length}</span></h3>
    {items.length ? <ul className="mt-2 grid gap-2">{items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border px-3 py-3"><span className="min-w-0"><b className="block text-sm text-foreground">{item.title}</b><small className="mt-1 block break-words text-xs leading-5 text-muted-foreground">{item.detail}</small></span><Link href={item.href} className="text-xs font-bold text-primary hover:underline">Görüntüle</Link></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">{empty}</p>}
  </div>
}

function EmptyMessage({ text, href, action }: { text: string; href: string; action: string }) {
  return <div className="mt-5 rounded-md border border-border bg-muted/40 px-4 py-4"><p className="text-sm text-muted-foreground">{text}</p><Link href={href} className="mt-3 inline-flex items-center text-sm font-bold text-primary hover:underline">{action} <ArrowRight className="ml-2 size-4" aria-hidden="true" /></Link></div>
}
