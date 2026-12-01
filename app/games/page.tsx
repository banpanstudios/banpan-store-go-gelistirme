import type { Metadata } from 'next'
import { getPublishedStoreApps } from '@/lib/storefront'
import { StoreCatalogPage } from '@/components/store-catalog-page'

export const metadata: Metadata = { title: 'Oyunlar | BANPAN Store Go', description: 'Mağaza yöneticilerince onaylanmış oyunları keşfet.' }

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  const rows = await getPublishedStoreApps()
  const games = rows.filter((app) => app.category.toLocaleLowerCase('tr-TR') === 'oyun').map((app) => ({ ...app, developerName: app.developerName ?? app.accountName ?? 'BANPAN Store Go' }))
  return <StoreCatalogPage title="Oyunlar" description="Mağazada yönetici onayından geçmiş oyunları tek bir yerde bul. Yeni oyunlar onaylandıkça burada listelenecek." apps={games} query={q} gamesOnly />
}
