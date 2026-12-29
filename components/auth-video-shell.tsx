import Link from 'next/link'
import type { ReactNode } from 'react'
import { BanpanWordmark } from '@/components/banpan-brand'

const watermarkRows = Array.from({ length: 9 }, (_, index) => index)

export function AuthVideoShell({ title, eyebrow = 'Düşünüyorum. Üretiyorum. İlerliyorum.', copy, points, homeHref = '/', children }: { title: string; eyebrow?: string; copy: string; points: string[]; homeHref?: string; children: ReactNode }) {
  return (
    <main data-animations-enabled="false" className="auth-video-screen">
      <video className="auth-video-bg" autoPlay muted loop playsInline preload="auto" poster="/images/login-video/login-showcase-poster.jpg" aria-hidden="true" tabIndex={-1}>
        <source src="/videos/login-showcase.mp4" type="video/mp4" />
      </video>
      <div className="auth-video-shade" aria-hidden="true" />
      <div className="showcase-watermark auth-video-watermark" aria-hidden="true">
        {watermarkRows.map((row) => <p key={row}>BANPAN Developer <span>/</span> BANPAN Store Go <span>/</span> BANPAN Developer <span>/</span> BANPAN Store Go</p>)}
      </div>

      <div className="auth-video-frame">
        <header className="auth-video-top">
          <Link href={homeHref} aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark inverse /></Link>
          <span className="thinking-indicator"><span className="thinking-dot" /> BANPAN · TÜRKİYE </span>
        </header>

        <div className="auth-video-layout">
          <section className="auth-video-hero" aria-label="BANPAN Store Go tanıtımı">
            <p className="auth-video-eyebrow">{eyebrow}</p>
            <h1 className="auth-video-title">{title}</h1>
            <p className="auth-video-copy">{copy}</p>
            <ul className="auth-video-points">{points.map((point) => <li key={point}>{point}</li>)}</ul>
          </section>
          {children}
        </div>

        <footer className="auth-video-foot">
          <span>BANPAN Developer · Evreni Anlamak</span>
          <span>BANPAN Store Go · Güvenli giriş</span>
        </footer>
      </div>
    </main>
  )
}
