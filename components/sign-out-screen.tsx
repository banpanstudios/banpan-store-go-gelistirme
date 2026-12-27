'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { BanpanWordmark } from '@/components/banpan-brand'

const watermarkRows = Array.from({ length: 9 }, (_, index) => index)

export function SignOutScreen() {
  const [seconds, setSeconds] = useState(4)

  useEffect(() => {
    const startedAt = Date.now()
    const interval = window.setInterval(() => {
      const left = Math.max(0, 4 - Math.floor((Date.now() - startedAt) / 1000))
      setSeconds(left)
      if (left <= 0) {
        window.clearInterval(interval)
        window.location.replace('/sign-in')
      }
    }, 200)
    return () => window.clearInterval(interval)
  }, [])

  return (
    <main className="auth-video-screen">
      <video className="auth-video-bg" autoPlay muted loop playsInline preload="auto" poster="/images/login-video/login-showcase-poster.jpg" aria-hidden="true" tabIndex={-1}>
        <source src="/videos/login-showcase.mp4" type="video/mp4" />
      </video>
      <div className="auth-video-shade" aria-hidden="true" />
      <div className="showcase-watermark auth-video-watermark" aria-hidden="true">
        {watermarkRows.map((row) => <p key={row}>BANPAN Developer <span>/</span> BANPAN Store Go <span>/</span> BANPAN Developer <span>/</span> BANPAN Store Go</p>)}
      </div>

      <div className="auth-video-frame auth-video-frame-center">
        <header className="auth-video-top">
          <Link href="/" aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark inverse /></Link>
          <span className="thinking-indicator"><span className="thinking-dot" /> OTURUM KAPATILDI</span>
        </header>

        <section className="auth-signout-panel" aria-labelledby="signout-title">
          <p className="auth-video-eyebrow">BANPAN Developer / BANPAN Store Go</p>
          <h1 id="signout-title" className="auth-video-title">Çıkış yapıldı.</h1>
          <p className="auth-video-copy">Oturumun güvenle kapatıldı. Tekrar görüşmek üzere.</p>
          <div className="auth-signout-actions">
            <Link href="/sign-in" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-[#ed3447] px-6 text-sm font-extrabold text-white transition hover:bg-[#d52d3e]">Giriş ekranına dön</Link>
            <span role="status" aria-live="polite" className="text-sm font-semibold text-white/70">{seconds} saniye içinde giriş ekranına yönlendirileceksin</span>
          </div>
        </section>

        <footer className="auth-video-foot">
          <span>BANPAN Developer · Evreni Anlamak</span>
          <span>BANPAN Store Go · Güvenli çıkış</span>
        </footer>
      </div>
    </main>
  )
}
