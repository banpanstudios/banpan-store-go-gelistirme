'use client'

import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bell, BookOpen, Briefcase, Camera, CircleHelp, Code2, Coins, Gamepad2, GraduationCap, HeartPulse, House, Image as ImageIcon,
  LayoutGrid, LogOut, Megaphone, MessageCircle, Music, Package, PackagePlus, Plane, Search, ShieldCheck, ShoppingBag, Sparkles, Trash2, UserRound, Video, Wallet, X,
} from 'lucide-react'
import { deleteApp } from '@/app/actions/apps'
import { DailyCrexClaim } from '@/components/daily-crex-claim'
import { PushNotificationControl } from '@/components/push-notification-control'
import { PlayAdRail } from '@/components/play/ad-rail'
import type { PlayAd } from '@/components/play/ad-rail'
import { PlayAppCard, PlayAppRow, PlayInstallAction, iconTone } from '@/components/play/play-app'
import type { PlayApp } from '@/components/play/play-app'
import { PlayFeatured } from '@/components/play/play-featured'

const brandLogo = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Ea4zavAJYnAeQUnHKxVflyQ0G7jQqI.png'

export type PlayPublishedApp = PlayApp & {
  userId: string
  developerLogo?: string | null
  developerBio: string
  developerWebsite: string | null
  developerVerified: boolean | null
  developerBadge: string | null
  reason: string
  highlights: string
  pricing?: string | null
  crexPrice?: number | null
  containsAds?: string | null
}

export type PlayOwnedApp = {
  id: string
  name: string
  category: string
  description: string
  status: string
  reviewStage: string
  reviewReason: string | null
  packageUrl?: string | null
}

function PlayMarquee({ announcement }: { announcement: string }) {
  const items = [announcement || 'BANPAN Store Go', 'BANPAN Developer', 'Her zaman daha ileri', 'Crex kazan, mağazada harca']
  const row = <>{items.map((item, index) => <span key={`${item}-${index}`} className="play-marquee-item"><b>{item}</b><i aria-hidden="true">·</i></span>)}</>
  return (
    <div className="play-marquee" role="region" aria-label="Mağaza duyuruları">
      <div className="play-marquee-track"><div className="play-marquee-group">{row}</div><div className="play-marquee-group" aria-hidden="true">{row}</div></div>
    </div>
  )
}

export type PlayStoreSettings = {
  accountPurpose: string
  supportAddress: string
  supportPhone: string
  supportEmail: string
  storeAnnouncement: string
  crexCardEnabled: boolean
  crexAdsEnabled: boolean
  adHourPrice: number
  animationsEnabled: boolean
  gameRotationMinutes: number
}

type PlayStoreProps = {
  user: { id: string; name: string; email: string; image: string | null }
  apps: PlayOwnedApp[]
  publishedApps: PlayPublishedApp[]
  activeAds: PlayAd[]
  query: string
  onQueryChange: (value: string) => void
  category: string
  onCategoryChange: (value: string) => void
  unreadCount: number
  onOpenInbox: () => void
  onOpenHelp: () => void
  onOpenProfile: () => void
  onCreateApp: () => void
  notifications: boolean
  onToggleNotifications: () => void
  defenderEnabled: boolean
  onToggleDefender: () => void
  onLogout: () => void
  onOpenDeveloper: (name: string) => void
  storeSettings: PlayStoreSettings
  crex: { balance: number; downloadReward: number; purchaseReward: number }
  crexAccountReady: boolean
}

function ownedStatus(app: PlayOwnedApp) {
  if (app.status === 'published' || app.reviewStage === 'published') return { label: 'Yayında', tone: 'is-live' }
  if (app.reviewStage === 'preprocessing_failed') return { label: 'Ön işlem başarısız', tone: 'is-error' }
  if (app.status === 'rejected' || app.reviewStage === 'rejected') return { label: 'Reddedildi', tone: 'is-error' }
  if (app.status === 'pending_review' || app.reviewStage === 'certification') return { label: 'İncelemede', tone: 'is-review' }
  if (app.reviewStage === 'publishing') return { label: 'Yayımlanıyor', tone: 'is-review' }
  return { label: app.status === 'draft' ? 'Taslak' : app.status, tone: '' }
}

function CategoryIcon({ category }: { category: string }) {
  const key = category.toLocaleLowerCase('tr-TR')
  if (key.includes('oyun')) return <Gamepad2 aria-hidden="true" />
  if (key.includes('fotoğraf') || key.includes('çizim') || key.includes('tasarım')) return <Camera aria-hidden="true" />
  if (key.includes('video')) return <Video aria-hidden="true" />
  if (key.includes('müzik')) return <Music aria-hidden="true" />
  if (key.includes('eğitim')) return <GraduationCap aria-hidden="true" />
  if (key.includes('kitap')) return <BookOpen aria-hidden="true" />
  if (key.includes('sağlık')) return <HeartPulse aria-hidden="true" />
  if (key.includes('yapay zeka')) return <Sparkles aria-hidden="true" />
  if (key.includes('geliştirici') || key.includes('kod')) return <Code2 aria-hidden="true" />
  if (key.includes('güvenlik')) return <ShieldCheck aria-hidden="true" />
  if (key.includes('iletişim') || key.includes('sosyal')) return <MessageCircle aria-hidden="true" />
  if (key.includes('alışveriş')) return <ShoppingBag aria-hidden="true" />
  if (key.includes('seyahat')) return <Plane aria-hidden="true" />
  if (key.includes('finans') || key.includes('para')) return <Wallet aria-hidden="true" />
  if (key.includes('iş')) return <Briefcase aria-hidden="true" />
  return <ImageIcon aria-hidden="true" />
}

export function PlayStore({ user, apps, publishedApps, activeAds, query, onQueryChange, category, onCategoryChange, unreadCount, onOpenInbox, onOpenHelp, onOpenProfile, onCreateApp, notifications, onToggleNotifications, defenderEnabled, onToggleDefender, onLogout, onOpenDeveloper, storeSettings, crex, crexAccountReady }: PlayStoreProps) {
  const [menuOpen, setMenuOpen] = useState(false)
  const accountRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menuOpen) return
    function handlePointer(event: PointerEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) setMenuOpen(false)
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [menuOpen])

  const categories = useMemo(() => ['Tümü', ...Array.from(new Set(publishedApps.map((app) => app.category)))], [publishedApps])
  const activeCategory = categories.includes(category) ? category : 'Tümü'
  const normalizedQuery = query.trim().toLocaleLowerCase('tr-TR')
  const searching = normalizedQuery.length > 0
  const filtering = activeCategory !== 'Tümü'
  const visibleApps = useMemo(() => publishedApps.filter((app) => {
    const matchesCategory = activeCategory === 'Tümü' || app.category === activeCategory
    const haystack = `${app.name} ${app.category} ${app.description} ${app.developerName}`.toLocaleLowerCase('tr-TR')
    return matchesCategory && (!normalizedQuery || haystack.includes(normalizedQuery))
  }), [activeCategory, normalizedQuery, publishedApps])

  const categoryTiles = useMemo(() => Array.from(new Set(publishedApps.map((app) => app.category))).map((name) => ({ name, count: publishedApps.filter((app) => app.category === name).length })), [publishedApps])
  const hasGameCategory = categoryTiles.some((tile) => tile.name.toLocaleLowerCase('tr-TR').includes('oyun'))

  function scrollToPublisher() {
    setMenuOpen(false)
    document.getElementById('publisher')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  function clearFilters() {
    onQueryChange('')
    onCategoryChange('Tümü')
  }

  async function removeApp(app: PlayOwnedApp) {
    if (!window.confirm(`${app.name} uygulamasını ve yayın kaydını silmek istediğine emin misin?`)) return
    await deleteApp(app.id)
    window.location.reload()
  }

  const searchForm = (variant: 'desktop' | 'mobile') => (
    <form role="search" className={`play-search ${variant === 'desktop' ? 'play-search-desktop' : 'play-search-mobile'}`} onSubmit={(event) => event.preventDefault()}>
      <Search aria-hidden="true" />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        aria-label="Mağazada ara"
        placeholder="Uygulama ve oyun ara"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
      />
      {query ? (
        <button type="button" className="play-search-clear" aria-label="Aramayı temizle" onClick={() => onQueryChange('')}>
          <X aria-hidden="true" />
        </button>
      ) : null}
    </form>
  )

  return (
    <>
      <PlayMarquee announcement={storeSettings.storeAnnouncement} />
      <header className="play-topbar">
        <div className="play-topbar-inner">
          <Link href="/" className="play-logo" aria-label="BANPAN Store Go ana sayfa">
            <img src={brandLogo} alt="" width={36} height={36} />
            <span>BANPAN <span className="play-logo-dim">Store</span></span>
          </Link>
          <nav className="play-topnav" aria-label="Ana gezinme">
            <Link href="/" aria-current="page" className="is-active">Ana sayfa</Link>
            <Link href="/apps">Uygulamalar</Link>
            <Link href="/games">Oyunlar</Link>
            <Link href="/crex">Crex</Link>
            <Link href="/developer/panel">Geliştirici</Link>
          </nav>
          {searchForm('desktop')}
          <div className="play-topbar-actions">
            <button type="button" className="play-iconbtn" aria-label="Yardım" onClick={onOpenHelp}>
              <CircleHelp aria-hidden="true" />
            </button>
            <button type="button" className="play-iconbtn" aria-label={unreadCount > 0 ? `Gelen kutusu, ${unreadCount} okunmamış bildirim` : 'Gelen kutusu'} onClick={onOpenInbox}>
              <Bell aria-hidden="true" />
              {unreadCount > 0 ? <span className="play-dot" aria-hidden="true" /> : null}
            </button>
            <div className="play-account" ref={accountRef}>
              <button type="button" className="play-avatar" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Hesap menüsü" onClick={() => setMenuOpen((open) => !open)}>
                {user.image ? <img src={user.image} alt="" /> : user.name.slice(0, 1).toLocaleUpperCase('tr-TR')}
              </button>
              {menuOpen ? (
                <div role="menu" aria-label="Hesap menüsü" className="play-menu">
                  <div className="play-menu-head">
                    <p className="text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs" style={{ color: 'var(--play-muted)' }}>{user.email}</p>
                  </div>
                  <div role="group" aria-label="Hesap">
                    <p className="play-menu-section-label">HESAP</p>
                    <button type="button" role="menuitem" className="play-menu-item" onClick={() => { setMenuOpen(false); onOpenProfile() }}>
                      <UserRound aria-hidden="true" /> Profil ve ayarlar
                    </button>
                  </div>
                  <hr className="play-menu-separator" aria-hidden="true" />
                  <div role="group" aria-label="Mağaza ve Crex">
                    <p className="play-menu-section-label">MAĞAZA & CREX</p>
                    <button type="button" role="menuitem" className="play-menu-item" onClick={scrollToPublisher}>
                      <Package aria-hidden="true" /> Uygulamalarım
                    </button>
                    <Link role="menuitem" href="/crex" className="play-menu-item" onClick={() => setMenuOpen(false)}>
                      <Coins aria-hidden="true" /> Crex mağazası
                    </Link>
                    <Link role="menuitem" href="/crex/hesap" className="play-menu-item" onClick={() => setMenuOpen(false)}>
                      <Wallet aria-hidden="true" /> Crex hesabım
                    </Link>
                    <Link role="menuitem" href="/advertise" className="play-menu-item" onClick={() => setMenuOpen(false)}>
                      <Megaphone aria-hidden="true" /> Sponsorlu reklam ver
                    </Link>
                  </div>
                  <hr className="play-menu-separator" aria-hidden="true" />
                  <div role="group" aria-label="Bildirimler ve güvenlik">
                    <p className="play-menu-section-label">BİLDİRİMLER & GÜVENLİK</p>
                    <button type="button" role="menuitem" className="play-menu-item" onClick={() => { setMenuOpen(false); onToggleNotifications() }}>
                      <Bell aria-hidden="true" /> Mağaza bildirimleri <small>{notifications ? 'Açık' : 'Kapalı'}</small>
                    </button>
                    <button type="button" role="menuitem" className="play-menu-item" onClick={() => { setMenuOpen(false); onToggleDefender() }}>
                      <ShieldCheck aria-hidden="true" /> BANPAN Defender <small>{defenderEnabled ? 'Açık' : 'Kapalı'}</small>
                    </button>
                    <div className="play-menu-push">
                      <PushNotificationControl />
                    </div>
                  </div>
                  <hr className="play-menu-separator" aria-hidden="true" />
                  <div role="group" aria-label="Destek">
                    <p className="play-menu-section-label">DESTEK</p>
                    <button type="button" role="menuitem" className="play-menu-item" onClick={() => { setMenuOpen(false); onOpenHelp() }}>
                      <CircleHelp aria-hidden="true" /> Yardım ve SSS
                    </button>
                  </div>
                  <hr className="play-menu-separator" aria-hidden="true" />
                  <button type="button" role="menuitem" className="play-menu-item is-danger" onClick={() => { setMenuOpen(false); onLogout() }}>
                    <LogOut aria-hidden="true" /> Çıkış yap
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </header>

      <div className="play-frame">
        <aside className="play-rail" aria-label="Mağaza menüsü">
          <nav aria-label="Mağaza bölümleri">
            <Link href="/" aria-current="page" className="play-rail-link is-active"><House aria-hidden="true" /> Ana sayfa</Link>
            <Link href="/games" className="play-rail-link"><Gamepad2 aria-hidden="true" /> Oyunlar</Link>
            <Link href="/apps" className="play-rail-link"><LayoutGrid aria-hidden="true" /> Uygulamalar</Link>
            <Link href="/crex" className="play-rail-link"><Coins aria-hidden="true" /> Crex mağazası</Link>
            <Link href="/crex/hesap" className="play-rail-link"><Wallet aria-hidden="true" /> Crex hesabım</Link>
          </nav>
          <hr className="play-rail-sep" />
          <nav aria-label="Yayıncı araçları">
            <button type="button" className="play-rail-link" onClick={scrollToPublisher}><Package aria-hidden="true" /> Uygulamalarım</button>
            <button type="button" className="play-rail-link" onClick={onCreateApp}><PackagePlus aria-hidden="true" /> Uygulama yayınla</button>
            <Link href="/advertise" className="play-rail-link"><Megaphone aria-hidden="true" /> Reklam ver</Link>
            <button type="button" className="play-rail-link" onClick={onOpenHelp}><CircleHelp aria-hidden="true" /> Yardım</button>
          </nav>
          <p className="play-rail-note">BANPAN Store Go<br />BANPAN Corporation markası</p>
        </aside>

        <div className="play-content">
          {searchForm('mobile')}

          {categories.length > 1 ? (
            <div className="play-chips" role="group" aria-label="Kategoriler">
              {categories.map((item) => (
                <button key={item} type="button" className={`play-chip${activeCategory === item ? ' is-active' : ''}`} aria-pressed={activeCategory === item} onClick={() => onCategoryChange(item)}>
                  {item}
                </button>
              ))}
            </div>
          ) : null}

          {searching || filtering ? (
            <section className="mt-4" aria-labelledby="play-results-title">
              <div className="play-section-head">
                <div>
                  <h1 id="play-results-title" className="play-title">{filtering ? activeCategory : 'Arama sonuçları'}</h1>
                  <p className="play-sub">{visibleApps.length} uygulama{searching ? ` · “${query.trim()}”` : ''}</p>
                </div>
                <button type="button" className="play-link" onClick={clearFilters}>Filtreleri temizle</button>
              </div>
              {visibleApps.length === 0 ? (
                <div className="play-empty">
                  <b>Sonuç bulunamadı</b>
                  İsteğinize sonuç bulamadık. Başka arama yapın.
                </div>
              ) : (
                <div className="play-list">
                  {visibleApps.map((app) => (
                    <PlayAppRow key={app.id} app={app} action={<PlayInstallAction app={app} />} onDeveloperClick={onOpenDeveloper} />
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              <PlayFeatured rotationMinutes={storeSettings.gameRotationMinutes} crexAdsEnabled={storeSettings.crexAdsEnabled} />

              <div className="play-ad-inline" aria-label="Sponsorlu reklamlar ve geliştirici geri bildirimi">
                <PlayAdRail ads={activeAds} hourPrice={storeSettings.adHourPrice} />
              </div>

              {publishedApps.length === 0 ? (
                <section className="play-section" aria-labelledby="play-empty-title">
                  <div className="play-empty">
                    <b id="play-empty-title">Mağazada henüz yayınlanmış uygulama yok</b>
                    Uygulamanızı yayınlamak için Geliştirici hesabı açın. 
                    <div className="mt-4 flex justify-center">
                      <button type="button" className="play-btn" onClick={onCreateApp}>Uygulama yayınlayın</button>
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  <section className="play-section" aria-labelledby="play-picked-title">
                    <div className="play-section-head">
                      <h2 id="play-picked-title" className="play-section-title">Sizin için seçilenler</h2>
                      <Link href="/apps" className="play-link">Tümünü gör</Link>
                    </div>
                    <div className="play-rail-row">
                      {publishedApps.map((app) => <PlayAppCard key={app.id} app={app} />)}
                    </div>
                  </section>

                  <section className="play-section" aria-labelledby="play-featured-apps-title">
                    <div className="play-section-head">
                      <h2 id="play-featured-apps-title" className="play-section-title">Öne çıkan uygulamalar</h2>
                      <Link href="/apps" className="play-link">Tümünü gör</Link>
                    </div>
                    <div className="play-list">
                      {publishedApps.slice(0, 6).map((app) => {
                        const pricing = app.pricing === 'Ücretli' && Number.isFinite(app.crexPrice) && app.crexPrice && app.crexPrice > 0
                          ? `${app.crexPrice.toLocaleString('tr-TR')} Crex`
                          : app.pricing === 'Ücretsiz' ? 'Ücretsiz' : 'Belirtilmedi'
                        return <PlayAppRow key={app.id} app={app} action={<PlayInstallAction app={app} />} onDeveloperClick={onOpenDeveloper} developerPanel={
                          <section aria-label={`${app.name} geliştirici ve uygulama bilgileri`}>
                            <p className="play-row-developer-title">BANPAN Developer</p>
                            <p className="play-row-developer-description">{app.highlights || app.reason || app.description}</p>
                            <div className="play-row-disclosures"><span>Reklam: {app.containsAds ?? 'Belirtilmedi'}</span><span>Fiyat: {pricing}</span></div>
                          </section>
                        } />
                      })}
                    </div>
                  </section>

                  <section className="play-section" aria-labelledby="play-cats-title">
                    <div className="play-section-head">
                      <h2 id="play-cats-title" className="play-section-title">Kategoriler</h2>
                    </div>
                    <div className="play-cat-grid">
                      {categoryTiles.map((tile, index) => (
                        <Link key={tile.name} href={tile.name.toLocaleLowerCase('tr-TR').includes('oyun') ? '/games' : `/apps?category=${encodeURIComponent(tile.name)}`} className="play-cat-tile">
                          <span className={`play-cat-icon${index % 2 === 1 ? ' is-blue' : ''}`}><CategoryIcon category={tile.name} /></span>
                          <span className="min-w-0">
                            <span className="play-cat-name block">{tile.name}</span>
                            <span className="play-cat-count">{tile.count} uygulama</span>
                          </span>
                        </Link>
                      ))}
                      {!hasGameCategory ? (
                        <Link href="/games" className="play-cat-tile">
                          <span className="play-cat-icon is-blue"><Gamepad2 aria-hidden="true" /></span>
                          <span className="min-w-0">
                            <span className="play-cat-name block">Oyunlar</span>
                            <span className="play-cat-count">Oyun dünyasını keşfet</span>
                          </span>
                        </Link>
                      ) : null}
                    </div>
                  </section>
                </>
              )}

              <section className="play-section" aria-labelledby="play-crex-title">
                <div className="play-crex">
                  <div className="play-crex-main">
                    <span className="play-crex-icon"><Coins aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <h2 id="play-crex-title" className="play-section-title">Crex ile kazan, mağazada harca</h2>
                      <p className="play-sub">Uygulama indirdiğinde +{crex.downloadReward} Crex, Crex ile satın aldığında +{crex.purchaseReward} Crex kazanırsın.</p>
                      {crexAccountReady ? <DailyCrexClaim /> : <p className="play-sub">Crex puanlarını görmek ve kullanmak için Crex hesabını etkinleştir.</p>}
                    </div>
                  </div>
                  <div className="play-crex-side">
                    {crexAccountReady ? <p className="play-balance">{crex.balance.toLocaleString('tr-TR')} <small>CREX</small></p> : null}
                    <div className="play-crex-actions">
                      <Link href="/crex" className="play-btn">{crexAccountReady ? 'Crex mağazasına git' : 'Crex hesabını etkinleştir'}</Link>
                      {crexAccountReady ? <Link href="/crex/hesap" className="play-btn play-btn-outline">Crex hesap merkezi</Link> : null}
                    </div>
                  </div>
                </div>
              </section>

              <section id="publisher" className="play-section scroll-mt-24" aria-labelledby="play-publisher-title">
                <div className="play-section-head">
                  <div>
                    <h2 id="play-publisher-title" className="play-section-title">Yayıncı stüdyosu</h2>
                    <p className="play-sub">Uygulamalarını yönet, inceleme durumunu takip et ve yeni yayın oluştur.</p>
                  </div>
                  <button type="button" className="play-btn" onClick={onCreateApp}>
                    <PackagePlus aria-hidden="true" className="size-4" /> Uygulama yayınla
                  </button>
                </div>
                {apps.length === 0 ? (
                  <div className="play-empty">
                    <b>Henüz uygulaman yok</b>
                    İlk uygulamanı ekleyerek yayıncı olmaya başla.
                  </div>
                ) : (
                  <div className="play-list">
                    {apps.map((app) => {
                      const status = ownedStatus(app)
                      return (
                        <div key={app.id} className="play-row is-owned">
                          <span aria-hidden="true" className={`play-app-icon is-sm ${iconTone(app.id || app.name)}`}>{app.name.slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
                          <div className="play-row-main">
                            <p className="play-row-name">{app.name}</p>
                            <p className="play-row-dev">{app.category} · {app.description}</p>
                            {app.reviewReason ? <p className="play-row-meta" style={{ color: 'var(--play-danger)' }}>{app.reviewReason}</p> : null}
                          </div>
                          <div className="play-row-action">
                            <span className={`play-status ${status.tone}`}>{status.label}</span>
                            {app.status === 'published' ? (
                              <Link href="/developer/settings" className="play-btn play-btn-outline">Geliştirici ayarları</Link>
                            ) : app.status === 'pending_review' ? (
                              <Link href="/developer/apps" className="play-btn play-btn-outline">Başvuruyu görüntüle</Link>
                            ) : (
                              <Link href={`/publish?appId=${encodeURIComponent(app.id)}`} className="play-btn play-btn-outline">Yayınla</Link>
                            )}
                            <button type="button" className="play-btn play-btn-quiet" aria-label={`${app.name} uygulamasını sil`} onClick={() => removeApp(app)}>
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </section>

              <section className="play-info" aria-labelledby="play-info-title">
                <div className="max-w-2xl">
                  <h2 id="play-info-title" className="play-section-title">Hesaplar neden açılır?</h2>
                  <p className="play-sub">{storeSettings.accountPurpose}</p>
                  {storeSettings.supportAddress ? <p className="play-sub">{storeSettings.supportAddress}</p> : null}
                </div>
                <div className="play-info-actions">
                  {storeSettings.supportEmail ? <a href={`mailto:${storeSettings.supportEmail}`} className="play-btn play-btn-outline">{storeSettings.supportEmail}</a> : null}
                  {storeSettings.supportPhone ? <a href={`tel:${storeSettings.supportPhone.replace(/[^+0-9]/g, '')}`} className="play-btn play-btn-outline">{storeSettings.supportPhone}</a> : null}
                </div>
              </section>
            </>
          )}
        </div>

        <aside className="play-adrail" aria-label="Sponsorlu reklamlar">
          {!searching && !filtering ? <PlayAdRail ads={activeAds} hourPrice={storeSettings.adHourPrice} /> : null}
        </aside>
      </div>

      <nav className="play-bottomnav" aria-label="Mağaza bölümleri">
        <Link href="/" aria-current="page" className="play-bottom-link is-active">
          <span className="play-bottom-icon"><House aria-hidden="true" /></span> Ana sayfa
        </Link>
        <Link href="/games" className="play-bottom-link">
          <span className="play-bottom-icon"><Gamepad2 aria-hidden="true" /></span> Oyunlar
        </Link>
        <Link href="/apps" className="play-bottom-link">
          <span className="play-bottom-icon"><LayoutGrid aria-hidden="true" /></span> Uygulamalar
        </Link>
        <Link href="/crex" className="play-bottom-link">
          <span className="play-bottom-icon"><Coins aria-hidden="true" /></span> Crex
        </Link>
      </nav>

      <footer className="play-footer">
        <div className="play-footer-inner">
          <p>© 2026 BANPAN Corporation · BANPAN Store Go</p>
          <nav aria-label="Alt bağlantılar" className="play-footer-links">
            <Link href="/apps">Uygulamalar</Link>
            <Link href="/games">Oyunlar</Link>
            <Link href="/crex">Crex mağazası</Link>
            <Link href="/help">Yardım</Link>
            <Link href="/rules">Kurallar</Link>
          </nav>
        </div>
      </footer>
    </>
  )
}
