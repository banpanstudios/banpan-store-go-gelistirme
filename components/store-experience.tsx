'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, CircleHelp, House, Palette } from 'lucide-react'
import { RingLoader } from '@/components/ring-loader'
import { StoreAssistant } from '@/components/store-assistant'
import { StoreUpdateOverlay } from '@/components/store-update-overlay'
import { updateUserSettings } from '@/app/actions/settings'
import { normalizeStoreTheme, storeThemeKey, type StoreRuntime } from '@/lib/store-style'

const fetcher = (url: string) => fetch(url).then((response) => response.json() as Promise<StoreRuntime>)

const themeOptions: [string, string][] = [
  ['black', 'Siyah'],
  ['transparent', 'Şeffaf'],
  ['personal', 'Kişisel'],
  ['white', 'Beyaz'],
  ['login', 'Giriş ekranı'],
]

const backdropImages = [
  { src: '/images/game-promo-neon.png', alt: '' },
  { src: '/images/game-promo-fantasy.png', alt: '' },
  { src: '/images/game-promo-cosmos.png', alt: '' },
  { src: '/images/store-spotlight.png', alt: '' },
]

const watermarkRows = Array.from({ length: 8 }, (_, index) => index)

const authRoutes = ['/sign-in', '/sign-up', '/sign-out', '/forgot-password']

export function StoreExperience({ children, runtime, initialTheme = 'transparent', partnerPortal = false }: { children: ReactNode; runtime: StoreRuntime; initialTheme?: string; partnerPortal?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const isAdminRoute = pathname.startsWith('/admin')
  const isAuthRoute = authRoutes.includes(pathname) || pathname.startsWith('/admin/login') || pathname.startsWith('/developer/login')
  const [launching, setLaunching] = useState(!isAdminRoute && !isAuthRoute)
  const [storeTheme, setStoreTheme] = useState(() => normalizeStoreTheme(initialTheme))
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const isAppDetailRoute = pathname.startsWith('/apps/')
  const showQuickLinks = !partnerPortal && !isAppDetailRoute && !['/', '/apps', '/games', '/sign-in', '/sign-up', '/sign-out', '/forgot-password', '/admin/login', '/developer/login', '/developer'].includes(pathname) && !pathname.startsWith('/admin')
  const showAssistant = !partnerPortal && !isAppDetailRoute && !['/sign-in', '/sign-up', '/sign-out', '/forgot-password', '/admin/login', '/developer/login', '/developer'].includes(pathname) && !pathname.startsWith('/admin')
  const isPlayRoute = ['/', '/apps', '/games'].includes(pathname)
  const themeKey = storeThemeKey(storeTheme)

  const { data: latestRuntime } = useSWR<StoreRuntime>('/api/store-runtime', fetcher, {
    fallbackData: runtime,
    refreshInterval: 15000,
    revalidateOnFocus: true,
    dedupingInterval: 5000,
  })
  const storeUpdateAvailable = Boolean(latestRuntime && latestRuntime.revision > runtime.revision)

  useEffect(() => {
    setStoreTheme(normalizeStoreTheme(initialTheme))
  }, [initialTheme])

  useEffect(() => {
    if (isAdminRoute || isAuthRoute) {
      setLaunching(false)
      return
    }
    setLaunching(true)
    const timeout = window.setTimeout(() => setLaunching(false), runtime.launchDurationMs)
    return () => window.clearTimeout(timeout)
  }, [pathname, runtime.launchDurationMs, isAdminRoute, isAuthRoute])

  function applyTheme(nextTheme: string) {
    const normalized = normalizeStoreTheme(nextTheme)
    setStoreTheme(normalized)
    setThemeMenuOpen(false)
    void updateUserSettings({ theme: normalized }).catch(() => undefined)
  }

  const styleVariables = {
    '--store-transition-duration': `${runtime.transitionDurationMs}ms`,
    '--store-launch-duration': `${runtime.launchDurationMs}ms`,
    ...(storeTheme.startsWith('personal:') ? { '--store-accent': storeTheme.slice(9) } : {}),
  } as CSSProperties

  return <>
    <div className={`store-shell store-theme-${themeKey} store-style-${runtime.style}`} data-store-theme={themeKey} data-store-style={runtime.style} style={styleVariables}>
      {themeKey === 'transparent' && <div className="store-image-backdrop" aria-hidden="true">
        {backdropImages.map((image) => <img key={image.src} src={image.src} alt={image.alt} />)}
        <div className="store-backdrop-veil" />
      </div>}
      {themeKey === 'login' && <div className="store-video-backdrop" aria-hidden="true">
        <video autoPlay muted loop playsInline preload="metadata" poster="/images/login-video/login-showcase-poster.jpg" tabIndex={-1}>
          <source src="/videos/login-showcase.mp4" type="video/mp4" />
        </video>
        <div className="store-video-watermark">
          {watermarkRows.map((row) => <p key={row}>BANPAN Developer <span>/</span> BANPAN Store Go <span>/</span> BANPAN Developer <span>/</span> BANPAN Store Go</p>)}
        </div>
        <div className="store-backdrop-veil" />
      </div>}
      {children}
      {launching && <div role="status" aria-live="polite" aria-label={pathname === '/' ? 'BANPAN Store Go açılıyor' : 'Sayfa yükleniyor'} className="store-launch-screen">
        <video className="store-launch-video" autoPlay muted loop playsInline preload="metadata" poster="/images/login-video/login-showcase-poster.jpg" aria-hidden="true" tabIndex={-1}>
          <source src="/videos/login-showcase.mp4" type="video/mp4" />
        </video>
        <div className="store-launch-shade" aria-hidden="true" />
        <div className="store-launch-content">
          <RingLoader size={104} className="store-launch-ring" />
          <p className="store-launch-title">BANPAN Store Go</p>
          <p className="store-launch-caption">ThinKing · sürekli düşünüyor</p>
          <div className="store-launch-thoughts" aria-label="Kullanıcı ve giriş işlemleri · BANPAN Store Go · Her zaman daha ileri · Evreni Anlamak">
            <span>Kullanıcı ve giriş işlemleri</span><span>BANPAN Store Go</span><span>Her zaman daha ileri</span><span>Evreni Anlamak</span>
          </div>
        </div>
      </div>}
      {storeUpdateAvailable && <StoreUpdateOverlay />}
    </div>
    {showAssistant && <div className={isPlayRoute ? 'play-assistant-host' : undefined}><StoreAssistant onApplyTheme={applyTheme} onRefresh={() => router.refresh()} /></div>}
    {showQuickLinks && <nav aria-label="Hızlı mağaza bağlantıları" className="store-quick-links">
      <Link href="/" aria-label="Ana sayfaya dön"><House aria-hidden="true" /> <span>Ana sayfa</span></Link>
      <Link href="/apps" aria-label="Uygulama mağazasına dön"><ArrowUpRight aria-hidden="true" /> <span>Mağaza</span></Link>
      <Link href="/help" aria-label="Mağaza dışı yardım merkezini aç"><CircleHelp aria-hidden="true" /> <span>Yardım</span></Link>
      <div className="store-theme-control">
        <button type="button" aria-label="Mağaza renk temasını seç" aria-expanded={themeMenuOpen} onClick={() => setThemeMenuOpen((open) => !open)}><Palette aria-hidden="true" /><span>Tema</span></button>
        {themeMenuOpen && <div className="store-theme-menu" role="group" aria-label="Mağaza temaları">
          {themeOptions.map(([value, label]) => {
            const target = value === 'personal' ? (storeTheme.startsWith('personal:') ? storeTheme : 'personal:#58c8f4') : value
            return <button key={value} type="button" aria-pressed={themeKey === value} onClick={() => applyTheme(target)}><span className={`theme-swatch theme-swatch-${value}`} aria-hidden="true" />{label}</button>
          })}
        </div>}
      </div>
    </nav>}
  </>
}
