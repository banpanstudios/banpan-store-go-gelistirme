'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Gamepad2, Sparkles } from 'lucide-react'

const gameSlides = [
  { eyebrow: 'OYUN KEŞFİ · 01', title: 'Yeni dünyalara dal.', description: 'Neon ışıklı şehirlerden gizemli diyarlara, sıradaki favori oyunun burada.', image: '/images/game-promo-neon.png', alt: 'Neon ışıklı fütüristik şehirde bir gezgin', href: '/games', cta: 'Oyunları keşfet' },
  { eyebrow: 'OYUN KEŞFİ · 02', title: 'Biraz daha uzağa git.', description: 'Büyülü ormanlarda dolaş, yeni hikâyeleri ve topluluk oyunlarını keşfet.', image: '/images/game-promo-fantasy.png', alt: 'Parlayan bir ormandaki antik taş geçit', href: '/games', cta: 'Oyunlara göz at' },
  { eyebrow: 'OYUN KEŞFİ · 03', title: 'Yıldızların ötesinde.', description: 'Uzayın derinliklerinde yeni oyunlar ve keşfedilecek dünyalar seni bekliyor.', image: '/images/game-promo-cosmos.png', alt: 'Yıldızlı gökyüzü altında yabancı bir okyanus', href: '/games', cta: 'Keşfe başla' },
]

export function StorefrontSpotlight({ appCount, announcement, rotationMinutes = 5, crexAdsEnabled = true, animationsEnabled = true }: { appCount: number; announcement: string; rotationMinutes?: number; crexAdsEnabled?: boolean; animationsEnabled?: boolean }) {
  const slides = crexAdsEnabled ? [...gameSlides, { eyebrow: 'BANPAN PAY · CREX', title: 'Puanlarını mağazada kullan.', description: 'Crex bakiyeni sanal mağaza kartında görüntüle, onaylı ürünleri puanlarınla keşfet.', image: '/images/game-promo-cosmos.png', alt: 'Crex mağazası için kozmik tanıtım görseli', href: '/crex', cta: 'Crex mağazasına git' }] : gameSlides
  const [activeIndex, setActiveIndex] = useState(0)
  const activeSlide = slides[activeIndex % slides.length]

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const interval = window.setInterval(() => setActiveIndex((index) => (index + 1) % slides.length), Math.max(1, rotationMinutes) * 60_000)
    return () => window.clearInterval(interval)
  }, [rotationMinutes, slides.length])

  function moveSlide(direction: number) {
    setActiveIndex((index) => (index + direction + slides.length) % slides.length)
  }

  return (
    <section aria-labelledby="storefront-title" className={`relative isolate mt-8 min-h-[32rem] overflow-hidden rounded-[2rem] border border-white/10 bg-[#101115] shadow-[0_28px_90px_-35px_rgba(0,0,0,.8)] sm:min-h-[36rem] ${animationsEnabled ? 'motion-safe:transition-all motion-safe:duration-700' : ''}`}>
      <Image key={activeSlide.image} src={activeSlide.image} alt="" fill priority sizes="(max-width: 1024px) 100vw, 1200px" className="-z-20 object-cover object-center" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080a0f]/95 via-[#080a0f]/75 to-[#080a0f]/5" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#080a0f]/80 via-transparent to-[#080a0f]/15" aria-hidden="true" />
      <div className="absolute -right-20 top-12 -z-10 size-72 rounded-full border border-white/10 bg-cyan-300/5 blur-2xl" aria-hidden="true" />
      <div className="flex min-h-[32rem] flex-col justify-between p-6 sm:min-h-[36rem] sm:p-10 lg:p-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/25 px-4 py-2 text-xs font-bold uppercase tracking-[.2em] text-[#a8e9ff] backdrop-blur-md"><Sparkles aria-hidden="true" className="size-4" /> BANPAN Store Go</div>
          <p className="max-w-md rounded-full border border-white/10 bg-black/25 px-4 py-2 text-right text-xs font-semibold text-white/80 backdrop-blur-md">{announcement}</p>
        </div>
        <div className="flex items-end justify-between gap-5">
          <div className="max-w-2xl pb-2">
            <p className="mb-4 text-xs font-bold tracking-[.2em] text-[#78dfff]">{activeSlide.eyebrow}</p>
            <h1 id="storefront-title" className="max-w-xl text-5xl font-black leading-[.98] tracking-[-.055em] text-white sm:text-6xl lg:text-7xl">{activeSlide.title}</h1>
            <p className="mt-5 max-w-lg text-sm leading-7 text-white/75 sm:text-base">{activeSlide.description}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={activeSlide.href} className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-[#54d2ff] px-5 text-sm font-extrabold text-[#07121a] transition hover:bg-[#8de4ff]"><Gamepad2 aria-hidden="true" className="size-4" /> {activeSlide.cta} <ArrowRight aria-hidden="true" className="size-4" /></Link>
              <Link href="/apps" className="inline-flex min-h-12 items-center rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10">Uygulama mağazası</Link>
            </div>
            <p className="mt-5 text-xs font-medium text-white/60">{appCount} topluluk uygulaması · Crex mağaza içi puanları</p>
          </div>
          <div className="hidden shrink-0 items-center gap-2 sm:flex">
            <button type="button" aria-label="Önceki vitrin görseli" onClick={() => moveSlide(-1)} className="grid size-11 place-items-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md hover:bg-white/15"><ArrowLeft aria-hidden="true" className="size-4" /></button>
            <span aria-hidden="true" className="min-w-12 text-center text-xs font-bold text-white/80">{activeIndex + 1} / {slides.length}</span>
            <button type="button" aria-label="Sonraki vitrin görseli" onClick={() => moveSlide(1)} className="grid size-11 place-items-center rounded-full border border-white/20 bg-black/30 text-white backdrop-blur-md hover:bg-white/15"><ArrowRight aria-hidden="true" className="size-4" /></button>
          </div>
        </div>
        <div className="flex items-center justify-center gap-2 sm:hidden" aria-label={`Vitrin ${activeIndex + 1} / ${slides.length}`}>
          {slides.map((slide, index) => <button key={slide.eyebrow} type="button" aria-label={`${index + 1}. vitrin görseline git`} aria-current={activeIndex === index ? 'true' : undefined} onClick={() => setActiveIndex(index)} className={`h-1.5 rounded-full transition-all ${activeIndex === index ? 'w-8 bg-[#54d2ff]' : 'w-2 bg-white/45'}`} />)}
        </div>
      </div>
      <span className="sr-only">{activeSlide.alt} Mağaza görseli yaklaşık {rotationMinutes} dakikada bir değişir.</span>
    </section>
  )
}
