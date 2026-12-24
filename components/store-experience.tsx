'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'
import { ArrowUpRight, CircleHelp, House } from 'lucide-react'
import { RingLoader } from '@/components/ring-loader'
import { StoreAssistant } from '@/components/store-assistant'

export function StoreExperience({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const [launching, setLaunching] = useState(true)
  const showQuickLinks = !['/sign-in', '/sign-up', '/admin/login', '/developer/login'].includes(pathname) && !pathname.startsWith('/admin')

  useEffect(() => {
    setLaunching(true)
    const timeout = window.setTimeout(() => setLaunching(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [pathname])

  return <>
    {children}
    <StoreAssistant />
    {showQuickLinks && <nav aria-label="Hızlı mağaza bağlantıları" className="store-quick-links">
      <Link href="/" aria-label="Ana sayfaya dön"><House aria-hidden="true" /> <span>Ana sayfa</span></Link>
      <Link href="/apps" aria-label="Uygulama mağazasına dön"><ArrowUpRight aria-hidden="true" /> <span>Mağaza</span></Link>
      <Link href="/help" aria-label="Yardım merkezini aç"><CircleHelp aria-hidden="true" /> <span>Yardım</span></Link>
    </nav>}
    {launching && <div role="status" aria-live="polite" aria-label={pathname === '/' ? 'BANPAN Store Go açılıyor' : 'Sayfa yükleniyor'} className="store-launch-screen">
      <div className="store-launch-content">
        <RingLoader size={104} className="store-launch-ring" />
        <p className="store-launch-title">BANPAN Store Go</p>
        <p className="store-launch-caption">{pathname === '/' ? 'Mağaza hazırlanıyor' : 'Sayfa açılıyor'}</p>
      </div>
    </div>}
  </>
}
