import type { Metadata } from 'next'
import { getPublishedStoreApps } from '@/lib/storefront'
import { StoreCatalogPage } from '@/components/store-catalog-page'

export const metadata: Metadata = { title: 'Oyunlar | BANPAN Store Go', description: 'Zevkinize göre oyunlar bulun indiirin ve oynayın.' }

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  const rows = await getPublishedStoreApps()
  const games = rows.filter((app) => app.category.toLocaleLowerCase('tr-TR') === 'oyun').map((app) => ({ ...app, developerName: app.developerName ?? app.accountName ?? 'BANPAN Store Go' }))
  return <StoreCatalogPage title="Oyunlar" description="Hibir uygulama bulunamadı" apps={games} query={q} gamesOnly />
}
