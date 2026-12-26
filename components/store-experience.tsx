'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import useSWR from 'swr'
import { ArrowUpRight, CircleHelp, House, Palette } from 'lucide-react'
import { RingLoader } from '@/components/ring-loader'
import { StoreAssistant } from '@/components/store-assistant'
import { StoreUpdateOverlay } from '@/components/store-update-overlay'
import type { StoreRuntime } from '@/lib/store-style'

const fetcher = (url: string) => fetch(url).then((response) => response.json() as Promise<StoreRuntime>)

export function StoreExperience({ children, runtime }: { children: ReactNode; runtime: StoreRuntime }) {
  const pathname = usePathname()
  const isAdminRoute = pathname.startsWith('/admin')
  const [launching, setLaunching] = useState(!isAdminRoute)
  const [storeTheme, setStoreTheme] = useState('dark')
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const showQuickLinks = !['/', '/apps', '/games', '/sign-in', '/sign-up', '/admin/login', '/developer/login', '/developer'].includes(pathname) && !pathname.startsWith('/admin')
  const showAssistant = !['/sign-in', '/sign-up', '/admin/login', '/developer/login', '/developer'].includes(pathname) && !pathname.startsWith('/admin')
  const isPlayRoute = ['/', '/apps', '/games'].includes(pathname)

  const { data: latestRuntime } = useSWR<StoreRuntime>('/api/store-runtime', fetcher, {
    fallbackData: runtime,
    refreshInterval: 15000,
    revalidateOnFocus: true,
    dedupingInterval: 5000,
  })
  const storeUpdateAvailable = Boolean(latestRuntime && latestRuntime.revision > runtime.revision)

  useEffect(() => {
    if (isAdminRoute) {
      setLaunching(false)
      return
    }
    setLaunching(true)
    const timeout = window.setTimeout(() => setLaunching(false), runtime.launchDurationMs)
    return () => window.clearTimeout(timeout)
  }, [pathname, runtime.launchDurationMs, isAdminRoute])

  const styleVariables = {
    '--store-transition-duration': `${runtime.transitionDurationMs}ms`,
    '--store-launch-duration': `${runtime.launchDurationMs}ms`,
  } as CSSProperties

  return <>
    <div className={`store-theme-${storeTheme} store-style-${runtime.style}`} data-store-theme={storeTheme} data-store-style={runtime.style} style={styleVariables}>
      {children}
      {launching && <div role="status" aria-live="polite" aria-label={pathname === '/' ? 'BANPAN Store Go açılıyor' : 'Sayfa yükleniyor'} className="store-launch-screen">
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
    {showAssistant && <div className={isPlayRoute ? 'play-assistant-host' : undefined}><StoreAssistant /></div>}
    {showQuickLinks && <nav aria-label="Hızlı mağaza bağlantıları" className="store-quick-links">
      <Link href="/" aria-label="Ana sayfaya dön"><House aria-hidden="true" /> <span>Ana sayfa</span></Link>
      <Link href="/apps" aria-label="Uygulama mağazasına dön"><ArrowUpRight aria-hidden="true" /> <span>Mağaza</span></Link>
      <Link href="/help" aria-label="Mağaza dışı yardım merkezini aç"><CircleHelp aria-hidden="true" /> <span>Yardım</span></Link>
      <div className="store-theme-control">
        <button type="button" aria-label="Mağaza renk temasını seç" aria-expanded={themeMenuOpen} onClick={() => setThemeMenuOpen((open) => !open)}><Palette aria-hidden="true" /><span>Tema</span></button>
        {themeMenuOpen && <div className="store-theme-menu" role="group" aria-label="Mağaza temaları">
          {[['white', 'Beyaz'], ['dark', 'Dark'], ['light', 'Açık'], ['personal', 'Kişisel']].map(([value, label]) => <button key={value} type="button" aria-pressed={storeTheme === value} onClick={() => { setStoreTheme(value); setThemeMenuOpen(false) }}><span className={`theme-swatch theme-swatch-${value}`} aria-hidden="true" />{label}</button>)}
        </div>}
      </div>
    </nav>}
  </>
}
