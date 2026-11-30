import type { Metadata } from 'next'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { getPublishedStoreApps } from '@/lib/storefront'
import { StoreCatalogPage } from '@/components/store-catalog-page'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export const metadata: Metadata = { title: 'Uygulamalar | BANPAN Store Go', description: 'Yönetici onayından geçmiş yayınlanmış uygulamaları keşfet.' }

export default async function AppsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/sign-in?error=restricted')
  const { q = '' } = await searchParams
  const rows = await getPublishedStoreApps()
  const apps = rows.map((app) => ({ ...app, developerName: app.developerName ?? app.accountName ?? 'BANPAN Store Go' }))
  return <StoreCatalogPage title="Uygulamalar" description="Yönetici incelemesinden geçerek mağazada yayınlanan uygulamaları keşfet. Kategorilere ve yayıncı bilgilerine göz at." apps={apps} query={q} />
}
