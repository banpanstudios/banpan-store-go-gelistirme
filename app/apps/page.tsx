import type { Metadata } from 'next'
import { getPublishedStoreApps } from '@/lib/storefront'
import { StoreCatalogPage } from '@/components/store-catalog-page'

export const metadata: Metadata = { title: 'Uygulamalar | BANPAN Store Go', description: 'Yönetici onayından geçmiş yayınlanmış uygulamaları keşfet.' }

export default async function AppsPage({ searchParams }: { searchParams: Promise<{ q?: string; category?: string }> }) {
  const { q = '', category = '' } = await searchParams
  const rows = await getPublishedStoreApps()
  const apps = rows.map((app) => ({ ...app, developerName: app.developerName ?? app.accountName ?? 'BANPAN Store Go' }))
  return <StoreCatalogPage title="Uygulamalar" description="Yönetici incelemesinden geçerek mağazada yayınlanan uygulamaları keşfet. Kategorilere ve yayıncı bilgilerine göz at." apps={apps} query={q} category={category} />
}
