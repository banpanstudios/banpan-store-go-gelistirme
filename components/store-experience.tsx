'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, CircleHelp, House, Palette } from 'lucide-react'
import { RingLoader } from '@/components/ring-loader'
import { StoreAssistant } from '@/components/store-assistant'

export function StoreExperience({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [launching, setLaunching] = useState(true)
  const [storeTheme, setStoreTheme] = useState('dark')
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const showQuickLinks = !['/sign-in', '/sign-up', '/admin/login', '/developer/login', '/developer'].includes(pathname) && !pathname.startsWith('/admin')
  const showAssistant = !['/sign-in', '/sign-up', '/admin/login', '/developer/login', '/developer'].includes(pathname)

  useEffect(() => {
    setLaunching(true)
    const timeout = window.setTimeout(() => setLaunching(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [pathname])

  return <>
    <div className={`store-theme-${storeTheme}`} data-store-theme={storeTheme}>{children}</div>
    {showAssistant && <StoreAssistant />}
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
  </>
}
