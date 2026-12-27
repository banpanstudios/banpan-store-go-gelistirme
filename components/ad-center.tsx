'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, useTransition, type FormEvent } from 'react'
import { upload } from '@vercel/blob/client'
import { Megaphone, ShieldCheck, Sparkles, UploadCloud, X } from 'lucide-react'
import { cancelStoreAd, submitStoreAd } from '@/app/actions/ads'
import { CREX_AD_MAX_HOURS, CREX_AD_MIN_HOURS } from '@/lib/crex-account'

type AdRow = {
  id: string
  title: string
  tagline: string
  imageUrl: string | null
  targetUrl: string
  hours: number
  ratePerHour: number
  totalCost: number
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'ended'
  rejectionReason: string | null
  startsAt: string | null
  endsAt: string | null
  createdAt: string
}

type AdCenterProps = {
  user: { id: string; name: string; email: string; verified: boolean }
  ratePerHour: number
  balance: number
  publishedApps: { name: string; slug: string }[]
  ads: AdRow[]
}

const hourPresets = [1, 6, 24, 72]

function formatCrex(value: number) {
  return value.toLocaleString('tr-TR')
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(iso))
}

function formatRemaining(endsAt: string) {
  const remainingMs = new Date(endsAt).getTime() - Date.now()
  if (remainingMs <= 0) return 'Süre doldu'
  const totalMinutes = Math.ceil(remainingMs / 60_000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours <= 0) return `${minutes} dk kaldı`
  return `${hours} sa ${minutes} dk kaldı`
}

function adStatus(ad: AdRow): { label: string; tone: string } {
  if (ad.status === 'pending') return { label: 'İncelemede', tone: 'is-review' }
  if (ad.status === 'approved') {
    if (ad.endsAt && new Date(ad.endsAt).getTime() <= Date.now()) return { label: 'Süresi doldu', tone: '' }
    return { label: ad.endsAt ? `Yayında · ${formatRemaining(ad.endsAt)}` : 'Yayında', tone: 'is-live' }
  }
  if (ad.status === 'rejected') return { label: 'Reddedildi', tone: 'is-error' }
  if (ad.status === 'cancelled') return { label: 'İptal edildi · iade yapıldı', tone: '' }
  return { label: 'Sona erdi', tone: '' }
}

async function uploadAdImage(file: File, userId: string, onProgress: (percentage: number) => void) {
  const safeOwner = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  return upload(`ads/${safeOwner}/${crypto.randomUUID()}-${safeName}`, file, {
    access: 'public',
    handleUploadUrl: '/api/ads/upload',
    contentType: file.type || 'image/png',
    multipart: false,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}

export function AdCenter({ user, ratePerHour, balance: startingBalance, publishedApps, ads }: AdCenterProps) {
  const router = useRouter()
  const [balance, setBalance] = useState(startingBalance)
  const [hours, setHours] = useState(6)
  const [targetUrl, setTargetUrl] = useState('')
  const [title, setTitle] = useState('')
  const [tagline, setTagline] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()
  const [cancellingId, setCancellingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => { setBalance(startingBalance) }, [startingBalance])

  const validHours = Number.isFinite(hours) && Number.isInteger(hours) && hours >= CREX_AD_MIN_HOURS && hours <= CREX_AD_MAX_HOURS
  const estimatedCost = validHours ? hours * ratePerHour : 0
  const insufficient = estimatedCost > 0 && estimatedCost > balance

  const totals = useMemo(() => {
    const active = ads.filter((ad) => ad.status === 'approved' && ad.endsAt && new Date(ad.endsAt).getTime() > Date.now()).length
    const pendingCount = ads.filter((ad) => ad.status === 'pending').length
    const spent = ads.filter((ad) => ad.status !== 'cancelled' && ad.status !== 'rejected').reduce((sum, ad) => sum + ad.totalCost, 0)
    return { active, pendingCount, spent }
  }, [ads])

  async function handleImageChange(file: File | null) {
    setError('')
    if (!file) return
    if (!/\.(jpe?g|png|webp)$/i.test(file.name)) {
      setError('Reklam görseli JPG, PNG veya WebP olmalı.')
      return
    }
    if (file.size > 4 * 1024 * 1024) {
      setError('Reklam görseli en fazla 4 MB olabilir.')
      return
    }
    setUploading(true)
    setUploadProgress(0)
    try {
      const blob = await uploadAdImage(file, user.id, setUploadProgress)
      setImageUrl(blob.url)
    } catch {
      setError('Görsel yüklenemedi. Oturumunu yenileyip tekrar dene.')
    } finally {
      setUploading(false)
      setUploadProgress(null)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (!validHours) {
      setError(`Yayın süresi ${CREX_AD_MIN_HOURS}–${CREX_AD_MAX_HOURS} saat arasında tam sayı olmalı.`)
      return
    }
    if (insufficient) {
      setError(`Bu reklam ${formatCrex(estimatedCost)} Crex. Cüzdanında ${formatCrex(balance)} Crex var; ${formatCrex(estimatedCost - balance)} Crex daha kazanıp tekrar deneyebilirsin.`)
      return
    }
    const form = event.currentTarget
    const data = new FormData(form)
    data.set('hours', String(hours))
    data.set('imageUrl', imageUrl)
    startTransition(async () => {
      try {
        const result = await submitStoreAd(data)
        setBalance(result.balance)
        setNotice(`Reklam başvurun incelemeye gönderildi ve ${formatCrex(result.cost)} Crex cüzdanından düşüldü. Yönetici kabul ederse ana sayfadaki sponsorlu alanda ${hours} saat yayında olacak.`)
        form.reset()
        setTitle('')
        setTagline('')
        setTargetUrl('')
        setImageUrl('')
        setHours(6)
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Reklam başvurusu gönderilemedi.')
      }
    })
  }

  function handleCancel(ad: AdRow) {
    if (!window.confirm(`“${ad.title}” reklamını iptal edip ${formatCrex(ad.totalCost)} Crex iadesi almak istediğine emin misin?`)) return
    setError('')
    setNotice('')
    setCancellingId(ad.id)
    startTransition(async () => {
      try {
        const result = await cancelStoreAd(ad.id)
        setBalance(result.balance)
        setNotice(`Reklam iptal edildi; ${formatCrex(result.refunded)} Crex cüzdanına iade edildi.`)
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Reklam iptal edilemedi.')
      } finally {
        setCancellingId(null)
      }
    })
  }

  return (
    <main className="adcenter">
      <div className="adcenter-inner">
        <nav className="crexhub-back" aria-label="Hızlı bağlantılar">
          <Link href="/">← Mağaza ana sayfası</Link>
          <Link href="/crex/hesap">Crex hesabım</Link>
          <Link href="/crex">Crex mağazası</Link>
        </nav>

        <header className="adcenter-head">
          <div>
            <p className="crexhub-eyebrow">BANPAN · SPONSORLU REKLAM MERKEZİ</p>
            <h1>Ana sayfada öne çık</h1>
            <p className="crexhub-lede">Reklamın yönetici incelemesinden geçtikten sonra ana sayfanın sağındaki sponsorlu alanda yayınlanır. Ücret Crex ile hesaplanır: <strong>1 saat = {ratePerHour} Crex</strong>.</p>
          </div>
          <div className="crexhub-balance" aria-label={`Crex bakiyesi ${formatCrex(balance)} Crex`}>
            <span>Crex cüzdanın</span>
            <strong>{formatCrex(balance)} <small>CREX</small></strong>
          </div>
        </header>

        <div className="adcenter-stats">
          <div className="crexhub-stat"><span>Yayındaki reklam</span><strong>{totals.active}</strong><small>Sponsorlu alanda gösteriliyor</small></div>
          <div className="crexhub-stat"><span>İnceleme bekleyen</span><strong>{totals.pendingCount}</strong><small>Yönetici onayı bekleniyor</small></div>
          <div className="crexhub-stat"><span>Saatlik ücret</span><strong>{ratePerHour} Crex</strong><small>Süre × saatlik ücret</small></div>
          <div className="crexhub-stat"><span>Toplam reklam harcaması</span><strong>{formatCrex(totals.spent)}</strong><small>Aktif ve tamamlanan kampanyalar</small></div>
        </div>

        {!user.verified ? (
          <p role="status" className="crexhub-msg is-error">Reklam başvurusu için e-posta hesabının doğrulanmış olması gerekiyor.</p>
        ) : null}
        {error ? <p role="alert" className="crexhub-msg is-error">{error}</p> : null}
        {notice ? <p role="status" className="crexhub-msg is-ok">{notice}</p> : null}

        <div className="adcenter-grid">
          <section className="crexhub-card" aria-labelledby="adcenter-form-title">
            <div className="crexhub-card-head">
              <div>
                <p className="crexhub-kicker">Yeni reklam</p>
                <h2 id="adcenter-form-title">Reklamını hazırla</h2>
              </div>
            </div>
            <form className="adcenter-form" onSubmit={handleSubmit}>
              <label>Başlık
                <input name="title" required minLength={3} maxLength={60} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Örn. Yeni oyunumuz yayında" />
              </label>
              <label>Reklam metni
                <textarea name="tagline" required minLength={10} maxLength={160} rows={3} value={tagline} onChange={(event) => setTagline(event.target.value)} placeholder="Kullanıcılara ne sunduğunu kısa ve net anlat." />
                <span className="adcenter-count">{tagline.length}/160</span>
              </label>
              <div className="adcenter-field">
                <label htmlFor="ad-target-url">Hedef bağlantı</label>
                <input id="ad-target-url" name="targetUrl" required maxLength={500} value={targetUrl} onChange={(event) => setTargetUrl(event.target.value)} placeholder="https://... veya /apps/uygulama-slug" />
                {publishedApps.length > 0 ? (
                  <select aria-label="Yayındaki uygulamalarımdan seç" className="adcenter-select" value={publishedApps.some((app) => `/apps/${app.slug}` === targetUrl) ? targetUrl : ''} onChange={(event) => { if (event.target.value) setTargetUrl(event.target.value) }}>
                    <option value="">Yayındaki uygulamalarımdan seç…</option>
                    {publishedApps.map((app) => <option key={app.slug} value={`/apps/${app.slug}`}>{app.name}</option>)}
                  </select>
                ) : null}
                <span className="adcenter-hint">Kendi yayınlanmış uygulamanın sayfasına ya da güvenli (HTTPS) sitene yönlendir.</span>
              </div>

              <div className="adcenter-field">
                <span className="adcenter-label">Reklam görseli <small>İsteğe bağlı · JPG, PNG, WebP · en fazla 4 MB</small></span>
                {imageUrl ? (
                  <div className="adcenter-image-preview">
                    <img src={imageUrl} alt="Yüklenen reklam görseli önizlemesi" />
                    <button type="button" className="crexhub-btn crexhub-btn-danger" onClick={() => setImageUrl('')}><X aria-hidden="true" /> Kaldır</button>
                  </div>
                ) : (
                  <label className="adcenter-upload">
                    <UploadCloud aria-hidden="true" />
                    <span>{uploading ? `Görsel yükleniyor… ${uploadProgress ?? 0}%` : 'Görsel seç ve yükle'}</span>
                    <input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={uploading} onChange={(event) => void handleImageChange(event.target.files?.[0] ?? null)} className="sr-only" />
                  </label>
                )}
              </div>

              <div className="adcenter-field">
                <label htmlFor="ad-hours">Yayın süresi (saat)</label>
                <div className="adcenter-hours">
                  <input id="ad-hours" name="hours" type="number" required min={CREX_AD_MIN_HOURS} max={CREX_AD_MAX_HOURS} step={1} value={hours} onChange={(event) => setHours(Number(event.target.value))} />
                  <div className="adcenter-presets" role="group" aria-label="Hazır süreler">
                    {hourPresets.map((preset) => (
                      <button key={preset} type="button" className={`crexhub-filter${hours === preset ? ' is-active' : ''}`} aria-pressed={hours === preset} onClick={() => setHours(preset)}>{preset} sa</button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="adcenter-cost" aria-live="polite">
                <span>{validHours ? `${hours} saat × ${ratePerHour} Crex` : 'Geçerli bir süre gir'}</span>
                <strong>{formatCrex(estimatedCost)} Crex</strong>
              </div>
              {insufficient ? <p className="crexhub-msg is-error">Bu süre için {formatCrex(estimatedCost - balance)} Crex eksik. Crex hesabından kazançlarını ve paylaşımlarını kontrol edebilirsin.</p> : null}

              <button type="submit" className="crexhub-btn crexhub-btn-primary adcenter-submit" disabled={pending || uploading || !user.verified || insufficient || !validHours}>
                <Megaphone aria-hidden="true" /> {pending ? 'Gönderiliyor…' : `İncelemeye gönder · ${formatCrex(estimatedCost)} Crex`}
              </button>
              <p className="adcenter-hint">Ücret başvuru anında cüzdanından düşülür. Yönetici reklamı reddederse tüm Crex ödemen hesabına otomatik iade edilir.</p>
            </form>
          </section>

          <div className="adcenter-side">
            <section className="crexhub-card" aria-labelledby="adcenter-preview-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Canlı önizleme</p>
                  <h2 id="adcenter-preview-title">Sponsorlu alanda nasıl görünür?</h2>
                </div>
              </div>
              <div className="play-ad-card adcenter-preview-card" aria-hidden="true">
                <div className="play-ad-media">
                  {imageUrl ? <img src={imageUrl} alt="" /> : <span className="play-ad-media-fallback"><Sparkles /></span>}
                  <span className="play-ad-tag">Sponsorlu</span>
                </div>
                <p className="play-ad-title">{title || 'Reklam başlığın'}</p>
                <p className="play-ad-text">{tagline || 'Kısa reklam metnin burada görünecek.'}</p>
                <p className="play-ad-sponsor">{user.name}</p>
              </div>
            </section>

            <section className="crexhub-card" aria-labelledby="adcenter-how-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Nasıl çalışır?</p>
                  <h2 id="adcenter-how-title">Üç adımda yayın</h2>
                </div>
              </div>
              <ol className="adcenter-steps">
                <li><span>1</span><div><b>Hazırla ve öde</b><p>Süreyi seç; ücret Crex ile anında hesaplanır (1 saat = {ratePerHour} Crex).</p></div></li>
                <li><span>2</span><div><b>Yönetici incelesin</b><p>Ekibimiz reklamı kurallara uygunluk açısından kontrol eder.</p></div></li>
                <li><span>3</span><div><b>Sponsorlu alanda yayınla</b><p>Kabul edilen reklamlar ana sayfanın sağındaki sponsorlu alanda gösterilir.</p></div></li>
              </ol>
              <p className="crexhub-hint"><ShieldCheck aria-hidden="true" /> Yalnızca onaylanan reklamlar yayınlanır. Reddedilen reklamların ücreti iade edilir.</p>
            </section>
          </div>
        </div>

        <section className="crexhub-card adcenter-ads" aria-labelledby="adcenter-ads-title">
          <div className="crexhub-card-head">
            <div>
              <p className="crexhub-kicker">Kampanyaların</p>
              <h2 id="adcenter-ads-title">Reklamlarım</h2>
            </div>
            <span className="crexhub-pill">{ads.length} başvuru</span>
          </div>
          {ads.length === 0 ? (
            <p className="crexhub-empty">Henüz reklam başvurun yok. İlk reklamını yukarıdaki formdan oluşturabilirsin.</p>
          ) : (
            <ul className="adcenter-list">
              {ads.map((ad) => {
                const status = adStatus(ad)
                return (
                  <li key={ad.id} className="adcenter-item">
                    <div className="adcenter-thumb">
                      {ad.imageUrl ? <img src={ad.imageUrl} alt={`${ad.title} reklam görseli`} /> : <span aria-hidden="true"><Megaphone /></span>}
                    </div>
                    <div className="adcenter-item-main">
                      <div className="adcenter-item-top">
                        <h3>{ad.title}</h3>
                        <span className={`play-status ${status.tone}`}>{status.label}</span>
                      </div>
                      <p>{ad.tagline}</p>
                      <p className="adcenter-item-meta">
                        {ad.hours} saat × {ad.ratePerHour} Crex = <strong>{formatCrex(ad.totalCost)} Crex</strong>
                        {ad.startsAt ? ` · Başlangıç ${formatDateTime(ad.startsAt)}` : ''}
                        {ad.endsAt ? ` · Bitiş ${formatDateTime(ad.endsAt)}` : ''}
                      </p>
                      {ad.rejectionReason ? <p className="adcenter-reason">Ret gerekçesi: {ad.rejectionReason}</p> : null}
                    </div>
                    {ad.status === 'pending' ? (
                      <button type="button" className="crexhub-btn crexhub-btn-danger" disabled={cancellingId === ad.id} onClick={() => handleCancel(ad)}>
                        {cancellingId === ad.id ? 'İptal ediliyor…' : 'İptal et ve iade al'}
                      </button>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </main>
  )
}
