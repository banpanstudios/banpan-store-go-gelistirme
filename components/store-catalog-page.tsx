import 'server-only'

import Link from 'next/link'
import { Coins, Gamepad2, House, LayoutGrid, Search, X } from 'lucide-react'
import { PlayAppRow } from '@/components/play/play-app'

export type StoreCatalogApp = {
  id: string
  slug: string
  name: string
  category: string
  description: string
  developerName: string
  downloadCount: number
  reviewCount: number
}

const brandLogo = 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Ea4zavAJYnAeQUnHKxVflyQ0G7jQqI.png'

export function StoreCatalogPage({ title, description, apps, query = '', category = '', gamesOnly = false }: { title: string; description: string; apps: StoreCatalogApp[]; query?: string; category?: string; gamesOnly?: boolean }) {
  const basePath = gamesOnly ? '/games' : '/apps'
  const trimmedQuery = query.trim()
  const normalizedQuery = trimmedQuery.toLocaleLowerCase('tr-TR')
  const scopedApps = apps.filter((app) => !gamesOnly || app.category.toLocaleLowerCase('tr-TR') === 'oyun')
  const availableCategories = Array.from(new Set(scopedApps.map((app) => app.category)))
  const activeCategory = availableCategories.includes(category) ? category : ''
  const matching = scopedApps.filter((app) => (!activeCategory || app.category === activeCategory) && `${app.name} ${app.category} ${app.description} ${app.developerName}`.toLocaleLowerCase('tr-TR').includes(normalizedQuery))

  function chipHref(nextCategory: string) {
    const params = new URLSearchParams()
    if (trimmedQuery) params.set('q', trimmedQuery)
    if (nextCategory) params.set('category', nextCategory)
    const search = params.toString()
    return search ? `${basePath}?${search}` : basePath
  }

  return (
    <main className="play-root">
      <header className="play-topbar">
        <div className="play-topbar-inner">
          <Link href="/" className="play-logo" aria-label="BANPAN Store Go ana sayfa">
            <img src={brandLogo} alt="" width={36} height={36} />
            <span>BANPAN <span className="play-logo-dim">Store</span></span>
          </Link>
          <nav className="play-topnav" aria-label="Ana gezinme">
            <Link href="/">Ana sayfa</Link>
            <Link href="/apps" aria-current={!gamesOnly ? 'page' : undefined} className={!gamesOnly ? 'is-active' : undefined}>Uygulamalar</Link>
            <Link href="/games" aria-current={gamesOnly ? 'page' : undefined} className={gamesOnly ? 'is-active' : undefined}>Oyunlar</Link>
            <Link href="/crex">Crex</Link>
            <Link href="/developer/panel">Geliştirici</Link>
          </nav>
          <form action={basePath} method="get" role="search" className="play-search play-search-desktop">
            <Search aria-hidden="true" />
            <label htmlFor="store-catalog-search" className="sr-only">Mağazada ara</label>
            <input id="store-catalog-search" type="text" name="q" defaultValue={query} placeholder="Uygulama ve oyun ara" enterKeyHint="search" />
            {activeCategory ? <input type="hidden" name="category" value={activeCategory} /> : null}
            {trimmedQuery ? (
              <Link href={chipHref(activeCategory)} className="play-search-clear" aria-label="Aramayı temizle">
                <X aria-hidden="true" />
              </Link>
            ) : null}
          </form>
          <div className="play-topbar-actions">
            <Link href="/sign-in" className="play-btn play-btn-outline">Giriş yap</Link>
          </div>
        </div>
      </header>

      <div className="play-frame">
        <aside className="play-rail" aria-label="Mağaza menüsü">
          <nav aria-label="Mağaza bölümleri">
            <Link href="/" className="play-rail-link"><House aria-hidden="true" /> Ana sayfa</Link>
            <Link href="/games" aria-current={gamesOnly ? 'page' : undefined} className={`play-rail-link${gamesOnly ? ' is-active' : ''}`}><Gamepad2 aria-hidden="true" /> Oyunlar</Link>
            <Link href="/apps" aria-current={!gamesOnly ? 'page' : undefined} className={`play-rail-link${!gamesOnly ? ' is-active' : ''}`}><LayoutGrid aria-hidden="true" /> Uygulamalar</Link>
            <Link href="/crex" className="play-rail-link"><Coins aria-hidden="true" /> Crex mağazası</Link>
          </nav>
          <p className="play-rail-note">BANPAN Store Go<br />BANPAN Corporation markası</p>
        </aside>

        <div className="play-content">
          <form action={basePath} method="get" role="search" className="play-search play-search-mobile">
            <Search aria-hidden="true" />
            <label htmlFor="store-catalog-search-mobile" className="sr-only">Mağazada ara</label>
            <input id="store-catalog-search-mobile" type="text" name="q" defaultValue={query} placeholder="Uygulama ve oyun ara" enterKeyHint="search" />
            {activeCategory ? <input type="hidden" name="category" value={activeCategory} /> : null}
            <button type="submit" className="play-search-clear" aria-label="Ara">
              <Search aria-hidden="true" />
            </button>
          </form>

          <header>
            <h1 className="play-title">{title}</h1>
            <p className="play-sub max-w-2xl">{description}</p>
          </header>

          {!gamesOnly && availableCategories.length > 0 ? (
            <nav aria-label="Kategoriler" className="play-chips mt-5">
              <Link href={chipHref('')} aria-current={!activeCategory ? 'page' : undefined} className={`play-chip play-chip-link${!activeCategory ? ' is-active' : ''}`}>Tümü</Link>
              {availableCategories.map((item) => (
                <Link key={item} href={chipHref(item)} aria-current={activeCategory === item ? 'page' : undefined} className={`play-chip play-chip-link${activeCategory === item ? ' is-active' : ''}`}>{item}</Link>
              ))}
            </nav>
          ) : null}

          <p className="play-sub mt-5" role="status">{matching.length} uygulama{trimmedQuery ? ` · “${trimmedQuery}”` : ''}</p>

          {matching.length === 0 ? (
            <div className="play-empty mt-3">
              <b>Sonuç bulunamadı</b>
              Farklı bir anahtar kelime ya da kategori dene.
            </div>
          ) : (
            <div className="play-list mt-2">
              {matching.map((app) => (
                <PlayAppRow key={app.id} app={app} action={<Link href={`/apps/${app.slug}`} className="play-btn play-btn-outline">İncele</Link>} />
              ))}
            </div>
          )}
        </div>
      </div>

      <nav className="play-bottomnav" aria-label="Mağaza bölümleri">
        <Link href="/" className="play-bottom-link">
          <span className="play-bottom-icon"><House aria-hidden="true" /></span> Ana sayfa
        </Link>
        <Link href="/games" aria-current={gamesOnly ? 'page' : undefined} className={`play-bottom-link${gamesOnly ? ' is-active' : ''}`}>
          <span className="play-bottom-icon"><Gamepad2 aria-hidden="true" /></span> Oyunlar
        </Link>
        <Link href="/apps" aria-current={!gamesOnly ? 'page' : undefined} className={`play-bottom-link${!gamesOnly ? ' is-active' : ''}`}>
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
    </main>
  )
}
