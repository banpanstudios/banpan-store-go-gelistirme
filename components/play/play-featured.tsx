'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight } from 'lucide-react'

type FeaturedSlide = {
  id: string
  eyebrow: string
  title: string
  description: string
  image: string
  href: string
  cta: string
}

const gameSlides: FeaturedSlide[] = [
  { id: 'neon', eyebrow: 'Oyunlar', title: 'Yeni dünyalara dal.', description: 'Neon ışıklı şehirlerden gizemli diyarlara, sıradaki favori oyunun burada.', image: '/images/game-promo-neon.png', href: '/games', cta: 'Oyunları keşfet' },
  { id: 'fantasy', eyebrow: 'Oyunlar', title: 'Biraz daha uzağa git.', description: 'Büyülü ormanlarda dolaş, yeni hikâyeleri ve topluluk oyunlarını keşfet.', image: '/images/game-promo-fantasy.png', href: '/games', cta: 'Oyunlara göz at' },
  { id: 'cosmos', eyebrow: 'Oyunlar', title: 'Yıldızların ötesinde.', description: 'Uzayın derinliklerinde yeni oyunlar ve keşfedilecek dünyalar seni bekliyor.', image: '/images/game-promo-cosmos.png', href: '/games', cta: 'Keşfe başla' },
]

const crexSlide: FeaturedSlide = {
  id: 'crex',
  eyebrow: 'BANPAN Crex',
  title: 'Puanlarını mağazada kullan.',
  description: 'Uygulama indirerek Crex kazan, onaylı ürünleri ve uygulamaları puanlarınla keşfet.',
  image: '/images/game-promo-cosmos.png',
  href: '/crex',
  cta: 'Crex mağazasına git',
}

export function PlayFeatured({ rotationMinutes = 5, crexAdsEnabled = true }: { rotationMinutes?: number; crexAdsEnabled?: boolean }) {
  const slides = crexAdsEnabled ? [...gameSlides, crexSlide] : gameSlides
  const [active, setActive] = useState(0)
  const current = active % slides.length

  useEffect(() => {
    if (slides.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const interval = window.setInterval(() => setActive((index) => (index + 1) % slides.length), Math.max(1, rotationMinutes) * 60_000)
    return () => window.clearInterval(interval)
  }, [rotationMinutes, slides.length])

  function move(direction: number) {
    setActive((index) => (index + direction + slides.length) % slides.length)
  }

  return (
    <>
      <section aria-roledescription="carousel" aria-label="Öne çıkanlar" className="play-featured">
        {slides.map((slide, index) => (
          <article key={slide.id} aria-hidden={index !== current} className={`play-featured-slide${index === current ? ' is-active' : ''}`}>
            <Image src={slide.image} alt="" fill priority={index === 0} sizes="(max-width: 1024px) 100vw, 1080px" />
            <p className="play-featured-eyebrow">{slide.eyebrow}</p>
            <h2 className="play-featured-title">{slide.title}</h2>
            <p className="play-featured-text">{slide.description}</p>
            <Link href={slide.href} className="play-featured-cta" tabIndex={index === current ? 0 : -1}>
              {slide.cta} <ArrowUpRight aria-hidden="true" />
            </Link>
          </article>
        ))}
        <div className="play-featured-controls">
          <div className="play-featured-dots" role="tablist" aria-label="Öne çıkan slaytlar">
            {slides.map((slide, index) => (
              <button key={slide.id} type="button" role="tab" aria-selected={index === current} aria-label={`${index + 1}. slayt: ${slide.title}`} className={`play-featured-dot${index === current ? ' is-active' : ''}`} onClick={() => setActive(index)} />
            ))}
          </div>
          <button type="button" className="play-featured-arrow" aria-label="Önceki slayt" onClick={() => move(-1)}>
            <ArrowLeft aria-hidden="true" />
          </button>
          <button type="button" className="play-featured-arrow" aria-label="Sonraki slayt" onClick={() => move(1)}>
            <ArrowRight aria-hidden="true" />
          </button>
        </div>
      </section>
      <div className="play-featured-mobile-dots" role="group" aria-label="Öne çıkan slaytlar">
        {slides.map((slide, index) => (
          <button key={slide.id} type="button" aria-pressed={index === current} aria-label={`${index + 1}. slayt: ${slide.title}`} className={`play-featured-dot${index === current ? ' is-active' : ''}`} onClick={() => setActive(index)} />
        ))}
      </div>
    </>
  )
}
