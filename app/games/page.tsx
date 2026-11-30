import type { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { getPublishedStoreApps } from '@/lib/storefront'
import { StoreCatalogPage } from '@/components/store-catalog-page'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Oyunlar | BANPAN Store Go', description: 'Mağaza yöneticilerince onaylanmış oyunları keşfet.' }

export default async function GamesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/sign-in?error=restricted')
  const { q = '' } = await searchParams
  const rows = await getPublishedStoreApps()
  const games = rows.filter((app) => app.category.toLocaleLowerCase('tr-TR') === 'oyun').map((app) => ({ ...app, developerName: app.developerName ?? app.accountName ?? 'BANPAN Store Go' }))
  return <StoreCatalogPage title="Oyunlar" description="Mağazada yönetici onayından geçmiş oyunları tek bir yerde bul. Yeni oyunlar onaylandıkça burada listelenecek." apps={games} query={q} gamesOnly />
}
