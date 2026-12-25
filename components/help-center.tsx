'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { ArrowRight, BookOpen, Search, ShieldCheck, UploadCloud } from 'lucide-react'

type HelpArticle = {
  slug: string
  title: string
  description: string
  category: string
  tags: string[]
  readTime: number
  featured: boolean
}

const categories = [
  { id: 'hepsi', label: 'Tüm konular' },
  { id: 'yükleme-takibi', label: 'Yükleme takibi' },
  { id: 'yayınlama', label: 'Paket ve yayın' },
  { id: 'güvenlik-crex', label: 'Güvenlik ve Crex' },
  { id: 'hesap', label: 'Hesap' },
  { id: 'indirme', label: 'İndirme' },
]

export function HelpCenter({ articles }: { articles: HelpArticle[] }) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('hepsi')
  const filteredArticles = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('tr')
    return articles.filter((article) => {
      const matchesCategory = category === 'hepsi' || article.category === category
      const searchableText = `${article.title} ${article.description} ${article.tags.join(' ')}`.toLocaleLowerCase('tr')
      return matchesCategory && (!normalizedQuery || searchableText.includes(normalizedQuery))
    })
  }, [articles, category, query])
  const featured = articles.filter((article) => article.featured).slice(0, 2)

  return <main id="top" className="min-h-screen bg-[#0b1018] text-[#f5f8fc]">
    <section className="border-b border-white/10 bg-[#111a25]">
      <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8 sm:pb-16 sm:pt-14">
        <Link href="/" className="text-sm font-semibold text-[#9daebe] transition hover:text-white">BANPAN Store Go <span aria-hidden="true">/</span> Yardım merkezi</Link>
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-[#58c8f4]">Destek ve rehberler</p>
            <h1 className="mt-3 max-w-3xl text-balance text-4xl font-black tracking-tight sm:text-6xl">Aradığın yanıt, doğru yerde.</h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[#b5c0cc]">Uygulama paketini hazırla, yükleme ve inceleme aşamalarını takip et; hesabını ve geliştirici anahtarını güvenle yönet.</p>
            <label className="mt-7 flex max-w-2xl items-center gap-3 rounded-2xl border border-white/15 bg-[#0b1018] px-4 py-3.5 focus-within:border-[#58c8f4] focus-within:ring-2 focus-within:ring-[#58c8f4]/30">
              <Search aria-hidden="true" className="size-5 shrink-0 text-[#58c8f4]" />
              <span className="sr-only">Yardım makalelerinde ara</span>
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Örn. imza hatası, başvuru durumu…" className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[#8e9aa8]" />
              <span className="hidden text-xs text-[#8e9aa8] sm:inline">{filteredArticles.length} rehber</span>
            </label>
          </div>
          <Link href="/publish" className="group flex items-center justify-between gap-4 rounded-2xl border border-[#58c8f4]/35 bg-[#142635] p-5 transition hover:border-[#58c8f4]">
            <span className="flex items-center gap-3"><span className="flex size-11 items-center justify-center rounded-xl bg-[#58c8f4] text-[#08141b]"><UploadCloud aria-hidden="true" className="size-5" /></span><span><span className="block text-sm font-bold">Yükleme durumunu izle</span><span className="mt-1 block text-xs leading-5 text-[#b5c0cc]">Yayıncı panelinde kendi başvuruların</span></span></span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-[#58c8f4] transition group-hover:translate-x-1" />
          </Link>
        </div>
      </div>
    </section>

    <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-14">
      <section aria-labelledby="status-guide-heading" className="grid gap-6 rounded-3xl border border-white/10 bg-[#111a25] p-6 sm:p-8 lg:grid-cols-[.8fr_1.2fr]">
        <div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">Yükleme takip rehberi</p><h2 id="status-guide-heading" className="mt-3 text-2xl font-bold">Dosya aktarımı ve yayın incelemesi ayrı aşamalardır.</h2><p className="mt-3 text-sm leading-6 text-[#b5c0cc]">Yüzde göstergesi yalnızca yüklemeyi ölçer. Başvuru gönderildikten sonra durum kartındaki aşama ve açıklama, inceleme sürecini gösterir.</p><Link href="/help/upload-status" className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-[#58c8f4] hover:text-white">Tüm aşamaları gör <ArrowRight aria-hidden="true" className="size-4" /></Link></div>
        <ol className="grid gap-3 sm:grid-cols-2">
          {[
            ['Yükleme', 'Dosyanın aktarımı ve yüzde ilerlemesi.'],
            ['Taslak', 'Paket hesabına kaydedildi; başvuru henüz gönderilmedi.'],
            ['İncelemede', 'Başvuru ve paket sertifikasyon aşamasında.'],
            ['Sonuç', 'Yayında, yayımlanıyor veya düzeltme gerekçesi gösterilir.'],
          ].map(([title, description], index) => <li key={title} className="flex gap-3 rounded-2xl border border-white/10 bg-[#0b1018] p-4"><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#58c8f4]/15 text-xs font-black text-[#58c8f4]">{index + 1}</span><span><span className="block text-sm font-bold">{title}</span><span className="mt-1 block text-xs leading-5 text-[#aab6c3]">{description}</span></span></li>)}
        </ol>
      </section>

      {featured.length > 0 && !query && category === 'hepsi' && <section className="mt-12" aria-labelledby="popular-heading"><div className="flex items-center gap-3"><BookOpen aria-hidden="true" className="size-5 text-[#58c8f4]" /><h2 id="popular-heading" className="text-xl font-bold">Öne çıkan rehberler</h2></div><div className="mt-5 grid gap-4 md:grid-cols-2">{featured.map((article) => <ArticleCard key={article.slug} article={article} />)}</div></section>}

      <section className="mt-12" aria-labelledby="all-articles-heading">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">Konu konu destek</p><h2 id="all-articles-heading" className="mt-2 text-2xl font-bold">Tüm yardım makaleleri</h2></div><p className="text-sm text-[#aab6c3]" aria-live="polite">{filteredArticles.length} rehber bulundu</p></div>
        <div className="mt-5 flex gap-2 overflow-x-auto pb-2" role="group" aria-label="Makaleleri konuya göre filtrele">{categories.map((item) => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(item.id)} className={`shrink-0 rounded-full border px-4 py-2 text-sm font-semibold transition ${category === item.id ? 'border-[#58c8f4] bg-[#58c8f4] text-[#08141b]' : 'border-white/15 bg-[#111a25] text-[#c2ccd6] hover:border-white/35'}`}>{item.label}</button>)}</div>
        {filteredArticles.length > 0 ? <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{filteredArticles.map((article) => <ArticleCard key={article.slug} article={article} />)}</div> : <p className="mt-5 rounded-2xl border border-dashed border-white/15 p-8 text-center text-sm text-[#aab6c3]">Bu aramayla eşleşen rehber yok. Farklı bir kelime dene veya mağaza yardımcısına sor.</p>}
      </section>

      <section className="mt-12 flex flex-col gap-4 rounded-3xl border border-[#58c8f4]/25 bg-[#142635] p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"><div className="flex items-start gap-4"><ShieldCheck aria-hidden="true" className="mt-1 size-6 shrink-0 text-[#58c8f4]" /><div><h2 className="text-lg font-bold">Hâlâ yardıma mı ihtiyacın var?</h2><p className="mt-1 text-sm leading-6 text-[#b5c0cc]">Sağ alttaki sabit LİSA düğmesiyle yazılı veya sesli olarak soru sor. Şifre, tek kullanımlık kod ya da özel anahtar paylaşma.</p></div></div><a href="#top" className="text-sm font-bold text-[#58c8f4] hover:text-white">Sayfanın başına dön ↑</a></section>
    </div>
  </main>
}

function ArticleCard({ article }: { article: HelpArticle }) {
  return <Link href={`/help/${article.slug}`} className="group flex min-h-40 flex-col rounded-2xl border border-white/10 bg-[#111a25] p-5 transition hover:-translate-y-0.5 hover:border-[#58c8f4]/50 hover:bg-[#14202d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#58c8f4]">
    <span className="text-[11px] font-bold uppercase tracking-[.14em] text-[#58c8f4]">{article.category.replaceAll('-', ' ')}</span><h3 className="mt-3 text-lg font-bold leading-snug">{article.title}</h3><p className="mt-2 line-clamp-2 text-sm leading-6 text-[#aab6c3]">{article.description}</p><span className="mt-auto flex items-center justify-between pt-5 text-xs text-[#94a1af]"><span>{article.readTime} dk okuma</span><ArrowRight aria-hidden="true" className="size-4 text-[#58c8f4] transition group-hover:translate-x-1" /></span>
  </Link>
}
