import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Content } from 'v0-cms/react'
import { cms } from '@/lib/cms'

export async function generateStaticParams() {
  const entries = await cms.getEntries('help')
  return entries.filter((entry) => entry.data.status === 'published').map((entry) => ({ slug: entry.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const article = await cms.getEntry('help', slug)
  if (!article || article.data.status !== 'published') return { title: 'Makale bulunamadı | Yardım Merkezi' }
  return { title: `${article.title} | Yardım Merkezi`, description: article.data.description ?? '' }
}

export default async function HelpArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const article = await cms.getEntry('help', slug)
  if (!article || article.data.status !== 'published') notFound()

  return <main className="min-h-screen bg-[#0b1018] px-5 py-8 text-[#f5f8fc] sm:px-8 sm:py-12">
    <article className="mx-auto max-w-3xl">
      <Link href="/help" className="text-sm font-semibold text-[#58c8f4] hover:text-white">← Yardım merkezine dön</Link>
      <header className="mt-9 border-b border-white/10 pb-7">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">{article.data.category.replaceAll('-', ' ')}</p>
        <h1 className="mt-3 text-balance text-3xl font-black leading-tight sm:text-5xl">{article.title}</h1>
        <p className="mt-4 text-base leading-7 text-[#b5c0cc]">{article.data.description}</p>
        <p className="mt-5 text-xs text-[#94a1af]">{article.data.readTime} dakika okuma · Güncelleme: {article.data.date}</p>
      </header>
      <Content markdown={article.body} className="help-article-content" />
      <footer className="mt-12 rounded-2xl border border-[#58c8f4]/25 bg-[#142635] p-5 sm:p-7"><h2 className="text-lg font-bold">Bu rehber yardımcı oldu mu?</h2><p className="mt-2 text-sm leading-6 text-[#b5c0cc]">Bir sonraki adımda kendi yükleme durumunu yayıncı merkezinden izle veya Lisa&apos;ya rehberin başlığını sor.</p><div className="mt-4 flex flex-wrap gap-3"><Link href="/publish" className="rounded-xl bg-[#58c8f4] px-4 py-2.5 text-sm font-bold text-[#08141b] hover:bg-[#83dcff]">Yükleme durumuma git</Link><Link href="/help" className="rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/5">Diğer rehberler</Link></div></footer>
    </article>
  </main>
}
