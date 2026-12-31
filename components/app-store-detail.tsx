import Image from 'next/image'
import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft, BadgeCheck, Download, ShieldCheck, Star } from 'lucide-react'
import { AppCrexActions } from '@/components/app-crex-actions'
import { AppReviews } from '@/components/app-reviews'

type Review = { id: string; userId: string; rating: number; comment: string; developerReply: string | null; createdAt: Date | null }
type AppData = {
  id: string
  slug: string
  name: string
  category: string
  description: string
  icon: string
  version: string
  packageUrl: string | null
  packageFormat: string
  packageFileName: string
  packageFileType: string
  screenshots: string[] | null
  authenticodeStatus: string
  authenticodePublisher: string
  authenticodeCertificateSubject: string
  authenticodeCertificateThumbprint: string
  authenticodeSha256: string
  packageSha256: string
  banpanSignatureVerified: boolean
  userId: string
}
type Recommendation = { id: string; slug: string; name: string; category: string; description: string; developerLogo: string | null }
type DetailValue = string | number | boolean | null

function cleanText(value: DetailValue, fallback = 'Belirtilmedi') {
  const text = String(value ?? '').trim()
  return text || fallback
}

function safeImageUrl(value: DetailValue) {
  if (typeof value !== 'string') return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.toString() : null
  } catch {
    return null
  }
}

function DetailPanel({ title, children }: { title: string; children: ReactNode }) {
  return <section className="app-detail-panel"><h2 className="app-detail-panel-title">{title}</h2>{children}</section>
}

export function AppStoreDetail({
  app,
  details,
  screenshotsDescription,
  recommendations,
  reviews,
  downloadCount,
  isDeveloper,
  isSignedIn,
  isPurchased,
  paid,
  price,
}: {
  app: AppData
  details: Record<string, DetailValue>
  screenshotsDescription: string
  recommendations: Recommendation[]
  reviews: Review[]
  downloadCount: number
  isDeveloper: boolean
  isSignedIn: boolean
  isPurchased: boolean
  paid: boolean
  price: number
}) {
  const safeScreenshots = Array.isArray(app.screenshots)
    ? app.screenshots.filter((url): url is string => typeof url === 'string' && safeImageUrl(url) !== null)
    : []
  const averageRating = reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : null
  const developerLogo = safeImageUrl(details.developerLogo)
  const facts = [
    ['Yayıncı', cleanText(details.developerName)],
    ['Kategori', app.category],
    ['Yaş derecelendirmesi', cleanText(details.ageRating)],
    ['Fiyatlandırma', paid ? `${price.toLocaleString('tr-TR')} Crex` : 'Ücretsiz'],
    ['Uygulama içi satın alma', cleanText(details.inAppPurchases)],
    ['Yayın bölgeleri', cleanText(details.regions)],
  ]

  return (
    <main className="app-detail-page min-h-screen">
      <header className="app-detail-topbar">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-8">
          <Link href="/" className="font-bold tracking-tight text-[var(--detail-text)]">BANPAN <span className="font-normal text-white/65">Store Go</span></Link>
          <Link href="/" className="inline-flex items-center gap-2 rounded px-2 py-2 text-sm font-medium text-white/75 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--detail-accent)]"><ArrowLeft aria-hidden="true" className="size-4" /> Mağazaya dön</Link>
        </div>
      </header>

      <section className="app-detail-banner">
        <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 pb-8 pt-10 sm:px-8 sm:pb-10 sm:pt-14 lg:flex-row lg:items-start">
          <div className="app-detail-app-icon" aria-hidden="true">
            {developerLogo ? <Image src={developerLogo} alt="" fill sizes="96px" unoptimized referrerPolicy="no-referrer" /> : <span>{app.icon || app.name.slice(0, 1)}</span>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="app-detail-eyebrow">{app.category}</p>
            <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl lg:text-5xl">{app.name}</h1>
            <p className="mt-2 text-base leading-relaxed text-white/75">{cleanText(details.developerName, app.description)}</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <span className="app-detail-chip">Sürüm {app.version}</span>
              <span className="app-detail-chip app-detail-chip-verified"><BadgeCheck aria-hidden="true" className="size-4" /> Yönetici onaylı</span>
              <span className="app-detail-chip">{paid ? `${price.toLocaleString('tr-TR')} Crex` : 'Ücretsiz'}</span>
              <span className="app-detail-chip">{downloadCount.toLocaleString('tr-TR')} indirme</span>
              <span className="app-detail-chip">{reviews.length.toLocaleString('tr-TR')} yorum</span>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3 text-sm text-white/80">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300"><Star aria-hidden="true" className="size-4 fill-current" />{averageRating ? averageRating.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : 'Yeni'}</span>
              <span aria-hidden="true" className="text-white/45">·</span>
              <span className="inline-flex items-center gap-1.5"><ShieldCheck aria-hidden="true" className="size-4 text-[var(--detail-accent)]" /> Güvenli ve incelenmiş yayın</span>
            </div>
          </div>
          <div className="app-detail-download-wrap">
            <AppCrexActions appId={app.id} packageAvailable={Boolean(app.packageUrl)} price={price} purchased={isPurchased} isOwner={isDeveloper} isSignedIn={isSignedIn} />
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-5 px-4 pb-14 pt-7 sm:px-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0">
          <DetailPanel title="Ekran görüntüleri">
            {safeScreenshots.length ? (
              <>
                <div className="app-detail-gallery">
                  {safeScreenshots.slice(0, 6).map((src, index) => <a className="app-detail-shot" href={src} target="_blank" rel="noreferrer" key={`${src}-${index}`} aria-label={`${app.name} ekran görüntüsü ${index + 1}, yeni sekmede aç`}><Image src={src} alt={`${app.name} uygulamasının ekran görüntüsü ${index + 1}`} fill sizes="(max-width: 720px) 86vw, (max-width: 1024px) 42vw, 28vw" unoptimized /></a>)}
                </div>
                {screenshotsDescription ? <p className="mt-4 text-sm leading-relaxed text-white/70">{screenshotsDescription}</p> : null}
              </>
            ) : <p className="text-sm leading-relaxed text-white/65">Bu uygulama için henüz ekran görüntüsü eklenmemiş.</p>}
          </DetailPanel>

          <div className="mt-4 grid gap-4">
            <DetailPanel title="Açıklama">
              <p className="whitespace-pre-wrap text-sm leading-7 text-white/80">{cleanText(details.content, app.description)}</p>
              {details.reason ? <p className="mt-4 whitespace-pre-wrap border-t border-white/10 pt-4 text-sm leading-7 text-white/70">{String(details.reason)}</p> : null}
            </DetailPanel>

            <DetailPanel title="Özellikler">
              <p className="whitespace-pre-wrap text-sm leading-7 text-white/80">{cleanText(details.highlights, 'Yayıncı henüz özellik ayrıntısı eklemedi.')}</p>
            </DetailPanel>

            <DetailPanel title="Bu sürümle yenilikler">
              <p className="text-sm leading-7 text-white/80">Sürüm {app.version} · {cleanText(details.packageReason, 'Yayıncı bu sürüm için ayrıca bir değişiklik notu paylaşmadı.')}</p>
            </DetailPanel>

            <DetailPanel title="Sistem gereksinimleri">
              <dl className="app-detail-facts">
                <div><dt>Paket biçimi</dt><dd>{cleanText(app.packageFormat)}</dd></div>
                <div><dt>Platform bilgisi</dt><dd>{cleanText(app.packageFileType, 'Yayıncı tarafından belirtilmedi')}</dd></div>
                <div><dt>Minimum sistem gereksinimleri</dt><dd>Yayıncı tarafından belirtilmedi</dd></div>
              </dl>
            </DetailPanel>

            <DetailPanel title="Ek bilgiler">
              <dl className="app-detail-facts app-detail-facts-grid">
                {facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
                <div><dt>Destek</dt><dd>{cleanText(details.support)}</dd></div>
                <div><dt>Gizlilik</dt><dd>{details.policyUrl ? <a href={String(details.policyUrl)} target="_blank" rel="noreferrer" className="text-[var(--detail-accent)] underline underline-offset-4">Gizlilik politikasını aç</a> : 'Belirtilmedi'}</dd></div>
                <div><dt>Yasal koşullar</dt><dd>{cleanText(details.legalTerms)}</dd></div>
                <div><dt>Toplanan veriler</dt><dd>{cleanText(details.collectedData)}</dd></div>
                <div><dt>İzinler</dt><dd>{cleanText(details.permissions)}</dd></div>
                <div><dt>Yayıncı doğrulaması</dt><dd className="inline-flex items-center gap-2"><BadgeCheck aria-hidden="true" className="size-4 text-[var(--detail-accent)]" /> BANPAN incelemesinden geçti</dd></div>
              </dl>
            </DetailPanel>
          </div>

          <div className="mt-5 app-detail-panel app-detail-reviews">
            <AppReviews appId={app.id} slug={app.slug} reviews={reviews} isDeveloper={isDeveloper} />
          </div>
        </div>

        <aside className="grid content-start gap-4">
          <section className="app-detail-panel">
            <h2 className="app-detail-panel-title">Güvenli yayın</h2>
            <p className="mt-3 text-sm leading-6 text-white/70">Bu uygulama mağazada yayımlanmadan önce BANPAN yönetici incelemesinden geçmiştir.</p>
            <div className="app-detail-status"><span className="app-detail-status-dot" /> Mağazada yayında</div>
            <div className="mt-3 rounded-lg border border-white/10 bg-black/20 p-3">
              <p className="app-detail-fact-label">Dijital imza</p>
              <p className="mt-2 text-sm font-semibold text-white">{app.packageFileType === 'PWA ZIP' || app.authenticodeStatus === 'not_required' ? 'PWA doğrulaması · Ed25519 imza' : app.authenticodeStatus === 'signed' ? 'Windows Authenticode imzalı' : 'İmza bilgisi bulunmuyor'}</p>
              <p className="mt-2 text-xs leading-5 text-white/60">BANPAN imzası: {app.banpanSignatureVerified ? 'Doğrulandı' : 'Doğrulanmadı'}</p>
            </div>
          </section>

          <section className="app-detail-panel">
            <h2 className="app-detail-panel-title">Daha fazlasını keşfet</h2>
            <div className="mt-4 grid gap-2">
              {recommendations.length ? recommendations.map((recommendation) => {
                const logo = safeImageUrl(recommendation.developerLogo)
                return <Link href={`/apps/${recommendation.slug}`} key={recommendation.id} className="app-detail-recommendation">
                  <span className="app-detail-recommendation-icon" aria-hidden="true">{logo ? <Image src={logo} alt="" fill sizes="40px" unoptimized referrerPolicy="no-referrer" /> : recommendation.name.slice(0, 1)}</span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold text-white">{recommendation.name}</span><span className="mt-1 block truncate text-xs text-white/60">{recommendation.category}</span></span>
                  <Download aria-hidden="true" className="size-4 shrink-0 text-white/50" />
                </Link>
              }) : <p className="text-sm leading-relaxed text-white/60">Şimdilik benzer uygulama bulunmuyor.</p>}
            </div>
          </section>

          <section className="app-detail-panel">
            <h2 className="app-detail-panel-title">Yayıncı</h2>
            <div className="mt-4 flex items-center gap-3">
              <span className="app-detail-recommendation-icon" aria-hidden="true">{developerLogo ? <Image src={developerLogo} alt="" fill sizes="40px" unoptimized referrerPolicy="no-referrer" /> : cleanText(details.developerName, app.name).slice(0, 1)}</span>
              <div className="min-w-0"><p className="truncate text-sm font-semibold text-white">{cleanText(details.developerName)}</p><p className="mt-1 text-xs text-white/60">{cleanText(details.developerBadge, 'BANPAN Store Go')}</p></div>
            </div>
            <p className="mt-3 text-sm leading-6 text-white/70">{cleanText(details.developerBio, 'Uygulama yayıncısı')}</p>
          </section>
        </aside>
      </div>
    </main>
  )
}
