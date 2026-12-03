'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { upload } from '@vercel/blob/client'
import { buyFontWithCrex, submitCrexFont } from '@/app/actions/crex'
import { ArrowLeft, ArrowRight, Coins, Sparkles } from 'lucide-react'

type ShopFont = { id: string; ownerId: string; name: string; description: string; fileUrl: string; price: number }

export function CrexShop({ fonts, balance, userId, cardEnabled, adsEnabled }: { fonts: ShopFont[]; balance: number; userId: string; cardEnabled: boolean; adsEnabled: boolean }) {
  const [fileUrl, setFileUrl] = useState('')
  const [status, setStatus] = useState('')
  const [pending, startTransition] = useTransition()

  async function uploadFont(file?: File) {
    if (!file) return
    if (!/\.(otf|ttf|woff2?)$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
      setStatus('Yalnızca WOFF, WOFF2, OTF veya TTF dosyası (en fazla 20 MB) yüklenebilir.')
      return
    }
    setStatus('Yazı tipi yükleniyor…')
    try {
      const cleanId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const blob = await upload(`fonts/${cleanId}/${crypto.randomUUID()}-${cleanName}`, file, { access: 'public', handleUploadUrl: '/api/fonts/upload', contentType: file.type || 'application/octet-stream' })
      setFileUrl(blob.url)
      setStatus('Dosya yüklendi. Başvurunu gönderebilirsin.')
    } catch {
      setStatus('Dosya yüklenemedi. Tekrar dene.')
    }
  }

  function purchase(fontId: string) {
    startTransition(async () => {
      try {
        await buyFontWithCrex(fontId)
        setStatus('Yazı tipi Crex ile alındı.')
        window.location.reload()
      } catch (error) {
        setStatus(error instanceof Error ? error.message : 'Satın alma tamamlanamadı.')
      }
    })
  }

  return <main className="min-h-screen bg-[#0b0c10] px-5 py-8 text-[#f4f4f5] sm:px-8 sm:py-10"><div className="mx-auto max-w-7xl">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-bold text-[#8ce1ff] transition hover:text-white"><ArrowLeft aria-hidden="true" className="size-4" /> Mağazaya dön</Link>
    <header className="relative isolate mt-6 overflow-hidden rounded-[2rem] border border-white/10 bg-[#12151c] shadow-[0_25px_90px_-35px_rgba(34,211,238,.3)]">
      <Image src="/images/game-promo-neon.png" alt="" fill priority sizes="100vw" className="-z-20 object-cover object-center opacity-60" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080b11]/95 via-[#080b11]/85 to-[#080b11]/30" aria-hidden="true" />
      <div className="flex min-h-[25rem] flex-col justify-between gap-8 p-6 sm:min-h-[29rem] sm:p-10 lg:flex-row lg:items-end lg:p-12">
        <div className="max-w-2xl"><p className="inline-flex items-center gap-2 rounded-full border border-cyan-200/20 bg-black/30 px-3 py-1.5 text-xs font-bold uppercase tracking-[.18em] text-[#8ce1ff]"><Sparkles aria-hidden="true" className="size-4" /> BANPAN · CREX PAY</p><h1 className="mt-5 text-5xl font-black leading-[.95] tracking-[-.055em] sm:text-6xl">Puanla keşfet.<br /><span className="text-[#8ce1ff]">Tasarımla ödüllendir.</span></h1><p className="mt-5 max-w-xl text-sm leading-7 text-white/75 sm:text-base">Crex puanlarını onaylı tasarım ürünlerinde kullan. Ürünler ve yayıncı başvuruları mağaza incelemesinden geçer.</p><Link href="#crex-products" className="mt-7 inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#54d2ff] px-5 text-sm font-extrabold text-[#07121a] transition hover:bg-[#a1ebff]">Mağazayı keşfet <ArrowRight aria-hidden="true" className="size-4" /></Link></div>
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/15 bg-black/35 p-4 backdrop-blur-xl sm:p-5"><Coins aria-hidden="true" className="size-6 text-[#8ce1ff]" /><div><p className="text-xs font-semibold uppercase tracking-wider text-white/55">Hesap bakiyesi</p><p className="mt-1 text-2xl font-black text-white">{balance.toLocaleString('tr-TR')} <span className="text-sm text-[#8ce1ff]">CREX</span></p></div></div>
      </div>
    </header>

    <div className="mt-6 grid gap-4 lg:grid-cols-[.85fr_1.15fr]">
      {cardEnabled && <article className="crex-card-glow crex-pay-rainbow relative isolate overflow-hidden rounded-[1.6rem] border border-cyan-100/15 bg-gradient-to-br from-[#123c52] via-[#0d2234] to-[#171527] p-6 sm:p-8"><div className="absolute -right-16 -top-20 -z-10 size-64 rounded-full border-[30px] border-cyan-100/10" aria-hidden="true" /><div className="flex items-center justify-between gap-3"><span className="text-sm font-black tracking-[.14em] text-white">CREX PAY</span><span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-cyan-100">Sanal Crex kartı</span></div><p className="mt-9 text-xs font-bold uppercase tracking-[.16em] text-white/55">Mağaza içi puan bakiyesi</p><p className="mt-2 text-4xl font-black text-white">{balance.toLocaleString('tr-TR')} <span className="text-base text-[#8ce1ff]">CREX</span></p><p className="mt-4 max-w-md text-xs leading-5 text-white/60">Gerçek banka kartı, kart numarası veya para transferi değildir. Yalnızca Crex puanlarını bu mağazadaki ürünlerde kullanır.</p></article>}
      {adsEnabled && <Link href="/games" className="group relative isolate flex min-h-48 items-end overflow-hidden rounded-[1.6rem] border border-white/10 bg-[#17181e] p-6 sm:p-8"><Image src="/images/game-promo-fantasy.png" alt="" fill sizes="(max-width: 1024px) 100vw, 50vw" className="-z-20 object-cover transition duration-700 group-hover:scale-105" /><div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080a0e]/90 via-[#080a0e]/55 to-transparent" aria-hidden="true" /><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Crex topluluk vitrini</p><h2 className="mt-2 text-2xl font-black text-white">Oyun dünyalarını keşfet</h2><p className="mt-2 text-sm text-white/70">Yeni görseller ve mağaza içi fırsatlar için göz at.</p></div><ArrowRight aria-hidden="true" className="mb-1 ml-auto size-5 shrink-0 text-white transition group-hover:translate-x-1" /></Link>}
    </div>

    <section id="crex-products" className="mt-12 scroll-mt-8"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-[#8ce1ff]">Crex ile al</p><h2 className="mt-2 text-3xl font-black tracking-tight text-white sm:text-4xl">Tasarım mağazası</h2><p className="mt-2 text-sm text-zinc-400">Onaylı yazı tipleri · Crex puanlarınla güvenli mağaza içi satın alma</p></div><span className="rounded-full border border-white/10 bg-[#17181e] px-4 py-2 text-xs font-bold text-zinc-300">{fonts.length} ürün</span></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{fonts.map((font, index) => <article key={font.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-[#17181e] transition duration-300 hover:-translate-y-1 hover:border-cyan-200/40 hover:shadow-[0_18px_45px_-24px_rgba(34,211,238,.4)]"><div className="relative h-36 overflow-hidden"><Image src={index % 2 === 0 ? '/images/game-promo-cosmos.png' : '/images/game-promo-fantasy.png'} alt="" fill sizes="(max-width: 768px) 100vw, 33vw" className="object-cover opacity-80 transition duration-500 group-hover:scale-105" /><div className="absolute inset-0 bg-gradient-to-t from-[#17181e] to-transparent" aria-hidden="true" /><span className="absolute bottom-3 left-4 rounded-full border border-white/15 bg-black/30 px-3 py-1 text-xs font-bold text-cyan-100 backdrop-blur">{font.price.toLocaleString('tr-TR')} CREX</span></div><div className="p-5"><h3 className="text-xl font-black text-white">{font.name}</h3><p className="mt-2 min-h-12 text-sm leading-6 text-zinc-400">{font.description}</p><a href={font.fileUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-bold text-[#8ce1ff] underline underline-offset-4">Yazı tipi dosyasını görüntüle</a><button disabled={pending || font.ownerId === userId || balance < font.price} onClick={() => purchase(font.id)} className="mt-4 block min-h-11 w-full rounded-xl bg-[#087da8] px-4 text-sm font-bold text-white transition hover:bg-[#0b9bc9] disabled:cursor-not-allowed disabled:opacity-45">{font.ownerId === userId ? 'Senin yayınladığın' : balance < font.price ? 'Yeterli Crex yok' : 'Crex ile satın al'}</button></div></article>)}{fonts.length === 0 && <div className="rounded-2xl border border-dashed border-white/15 bg-[#14151a] p-7 text-sm text-zinc-400 sm:col-span-2 xl:col-span-3"><p className="font-bold text-white">Henüz ürün vitrini boş</p><p className="mt-2">İlk özgün yazı tipini gönder. Yönetici incelemesi tamamlanınca Crex mağazasında listelenecek.</p></div>}</div>
    </section>

    <section className="mt-12 rounded-[1.7rem] border border-white/10 bg-[#14151a] p-6 sm:p-8"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Yayıncı alanı</p><h2 className="mt-2 text-2xl font-black text-white">Yeni bir tasarımı paylaş</h2><p className="mt-2 text-sm leading-6 text-zinc-400">Yayıncı fiyatını belirler. Ürün, güvenlik ve içerik incelemesi için yönetici onayına gider.</p></div><form action={async (formData) => { if (!fileUrl) { setStatus('Önce yazı tipi dosyasını yükle.'); return } formData.set('fileUrl', fileUrl); try { await submitCrexFont(formData); setFileUrl(''); setStatus('Başvurun yönetici incelemesine gönderildi.'); window.location.reload() } catch (error) { setStatus(error instanceof Error ? error.message : 'Başvuru gönderilemedi.') } }} className="mt-6 grid gap-4 md:grid-cols-2"><label className="grid gap-2 text-sm font-semibold text-zinc-200">Yazı tipi adı<input name="name" required minLength={2} maxLength={80} className="h-11 rounded-xl border border-white/10 bg-[#0b0c10] px-3" /></label><label className="grid gap-2 text-sm font-semibold text-zinc-200">Fiyat (Crex)<input name="price" type="number" required min={1} max={100000} step={1} className="h-11 rounded-xl border border-white/10 bg-[#0b0c10] px-3" /></label><label className="grid gap-2 text-sm font-semibold text-zinc-200 md:col-span-2">Açıklama<textarea name="description" required minLength={10} maxLength={1000} rows={3} className="rounded-xl border border-white/10 bg-[#0b0c10] p-3" /></label><label className="grid gap-2 text-sm font-semibold text-zinc-200 md:col-span-2">Yazı tipi dosyası (WOFF/WOFF2/OTF/TTF)<input required type="file" accept=".woff,.woff2,.otf,.ttf,font/*" onChange={(event) => void uploadFont(event.target.files?.[0])} className="rounded-xl border border-white/10 bg-[#0b0c10] p-3 text-sm" /></label><button disabled={pending || !fileUrl} className="min-h-11 rounded-xl bg-[#54d2ff] px-5 text-sm font-black text-[#07121a] disabled:opacity-50 md:col-span-2">İncelemeye gönder</button></form>{status && <p role="status" className="mt-4 rounded-xl border border-cyan-200/15 bg-cyan-200/5 p-3 text-sm font-semibold text-[#8ce1ff]">{status}</p>}</section>
  </div></main>
}
