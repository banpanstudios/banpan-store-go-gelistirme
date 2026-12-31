'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, type ReactNode } from 'react'
import { Activity, BarChart3, BookOpen, Coins, HelpCircle, LayoutDashboard, Megaphone, Menu, PackagePlus, Settings, Store, X } from 'lucide-react'

type NavItem = { label: string; href: string; icon: typeof LayoutDashboard; match?: string[] }

export function DeveloperShell({ children, email, storeHomeHref, title, description }: { children: ReactNode; email: string; storeHomeHref: string; title: string; description?: string }) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  const groups: { heading: string; items: NavItem[] }[] = [
    { heading: 'Genel', items: [
      { label: 'Genel bakış', href: '/developer/panel', icon: LayoutDashboard },
      { label: 'Analizler', href: '/developer/analytics', icon: BarChart3 },
      { label: 'Operasyon masası', href: '/developer/operations', icon: Activity },
    ] },
    { heading: 'Uygulamalar', items: [
      { label: 'Paket yükle', href: '/publish', icon: PackagePlus },
      { label: 'Uygulamalarım', href: '/developer/apps', icon: Store },
    ] },
    { heading: 'Büyüme', items: [
      { label: 'Reklam ver', href: '/advertise', icon: Megaphone },
      { label: 'Crex hesabım', href: '/crex/hesap', icon: Coins },
    ] },
    { heading: 'Hesap', items: [
      { label: 'Geliştirici ayarları', href: '/developer/settings', icon: Settings },
      { label: 'Yardım merkezi', href: '/help', icon: HelpCircle },
      { label: 'Belgeler', href: '/developer/docs', icon: BookOpen },
    ] },
  ]

  function isActive(href: string) {
    return pathname === href
  }

  const nav = (
    <nav aria-label="Geliştirici menüsü" className="grid gap-6">
      {groups.map((group) => (
        <div key={group.heading}>
          <p className="dev-shell-heading">{group.heading}</p>
          <ul className="mt-2 grid gap-0.5">
            {group.items.map((item) => {
              const Icon = item.icon
              const active = isActive(item.href)
              return (
                <li key={item.label}>
                  <Link href={item.href} onClick={() => setOpen(false)} aria-current={active ? 'page' : undefined} className="dev-shell-link" data-active={active}>
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      ))}
    </nav>
  )

  return (
    <div className="dev-shell">
      <header className="dev-shell-top">
        <div className="flex items-center gap-3">
          <button type="button" className="dev-shell-burger" aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <Link href="/developer/panel" className="dev-shell-brand">
            <span className="dev-shell-logo" aria-hidden="true"><i /><i /><i /><i /></span>
            <span><b>BANPAN</b> Geliştirici Merkezi</span>
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <Link href={storeHomeHref} className="dev-shell-top-link">Mağazaya git</Link>
          <span className="dev-shell-user" title={email}>{email}</span>
          <a href="/auth/exit?to=signout" className="dev-shell-top-link">Çıkış</a>
        </div>
      </header>
      <div className="dev-shell-body">
        <aside className="dev-shell-side" data-open={open}>{nav}</aside>
        {open && <button type="button" aria-label="Menüyü kapat" className="dev-shell-scrim" onClick={() => setOpen(false)} />}
        <main className="dev-shell-main">
          <div className="dev-shell-title">
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {children}
        </main>
      </div>
    </div>
  )
}
