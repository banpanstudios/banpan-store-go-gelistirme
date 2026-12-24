import type { Metadata } from 'next'
import { HelpCenter } from '@/components/help-center'
import { cms } from '@/lib/cms'

export const metadata: Metadata = {
  title: 'Yardım Merkezi | BANPAN Store Go',
  description: 'Paket yükleme, yayın başvurusu, uygulama indirme, hesap güvenliği ve Crex rehberleri.',
}

export default async function HelpPage() {
  const entries = await cms.getEntries('help')
  const articles = entries
    .filter((entry) => entry.data.status === 'published')
    .sort((a, b) => Number(b.data.featured) - Number(a.data.featured) || a.title.localeCompare(b.title, 'tr'))
    .map((entry) => ({
      slug: entry.slug,
      title: entry.title,
      description: entry.data.description ?? '',
      category: entry.data.category,
      tags: entry.data.tags,
      readTime: entry.data.readTime,
      featured: entry.data.featured,
    }))

  return <HelpCenter articles={articles} />
}
