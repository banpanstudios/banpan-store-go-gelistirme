import Link from 'next/link'
import { ArrowUpRight, Megaphone, MessageCircle, Sparkles } from 'lucide-react'

export type PlayAd = {
  id: string
  title: string
  tagline: string
  imageUrl: string | null
  href: string
  external: boolean
  advertiserName: string
  advertiserLogo?: string | null
}

function AdCardBody({ ad }: { ad: PlayAd }) {
  return (
    <>
      <div className="play-ad-media">
        {ad.imageUrl ? <img src={ad.imageUrl} alt="" loading="lazy" /> : <span className="play-ad-media-fallback" aria-hidden="true"><Sparkles /></span>}
        <span className="play-ad-tag">Sponsorlu</span>
      </div>
      <p className="play-ad-title">{ad.title}</p>
      <p className="play-ad-text">{ad.tagline}</p>
      <span className="play-ad-sponsor">
        <span className="play-ad-avatar" aria-hidden="true">
          {ad.advertiserLogo ? <img src={ad.advertiserLogo} alt="" loading="lazy" /> : ad.advertiserName.slice(0, 1).toLocaleUpperCase('tr-TR')}
        </span>
        <span className="play-ad-sponsor-name">{ad.advertiserName}</span>
        <ArrowUpRight aria-hidden="true" className="play-ad-arrow" />
      </span>
    </>
  )
}

export function PlayAdCard({ ad }: { ad: PlayAd }) {
  return ad.external ? (
    <a href={ad.href} target="_blank" rel="sponsored noopener noreferrer" className="play-ad-card">
      <AdCardBody ad={ad} />
    </a>
  ) : (
    <Link href={ad.href} className="play-ad-card">
      <AdCardBody ad={ad} />
    </Link>
  )
}

export function PlayAdRail({ ads, hourPrice }: { ads: PlayAd[]; hourPrice: number }) {
  return (
    <div className="play-adrail-content">
      <div className="play-adrail-inner">
      <div className="play-adrail-head">
        <span className="play-adrail-title">Sponsorlu</span>
        <span className="play-adrail-sub">Reklam alanı</span>
      </div>
      {ads.length === 0 ? (
        <div className="play-adrail-empty">
          <span className="play-adrail-empty-icon" aria-hidden="true"><Megaphone /></span>
          <b>Bu alan kiralık</b>
          <p>Reklamın ana sayfada burada görünsün.</p>
          <p className="play-adrail-price">{hourPrice} Crex <small>/ saat</small></p>
          <Link href="/advertise" className="play-btn">Reklam ver</Link>
        </div>
      ) : (
        <>
          {ads.map((ad) => <PlayAdCard key={ad.id} ad={ad} />)}
          <Link href="/advertise" className="play-adrail-more">Sen de reklam ver · {hourPrice} Crex/saat</Link>
        </>
      )}
      </div>
      <Link href="/apps" className="play-ad-feedback">
        <MessageCircle aria-hidden="true" />
        <span><strong>Geliştiricilere geri bildirim gönder</strong><small>Bir uygulama seçip yorumunu paylaş.</small></span>
        <ArrowUpRight aria-hidden="true" className="play-ad-feedback-arrow" />
      </Link>
    </div>
  )
}
