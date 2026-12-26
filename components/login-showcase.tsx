import type { CSSProperties } from 'react'
import { BadgeCheck, CarFront, Code2, ShieldCheck } from 'lucide-react'
import { BanpanWordmark } from '@/components/banpan-brand'

const characterUrl = '/images/login-character.png'
const dragonUrl = '/images/banpan-dragon.png'
const features = [
  { icon: ShieldCheck, title: 'Kullanıcı ve giriş işlemleri', copy: 'Güvenli giriş, korumalı hesap.' },
  { icon: Code2, title: 'BANPAN Store Go', copy: 'Oyun, uygulama ve üretici araçları.' },
  { icon: BadgeCheck, title: 'Her zaman daha ileri', copy: 'En sonda: Evreni Anlamak.' },
]
const watermarkRows = Array.from({ length: 9 }, (_, index) => index)

export function LoginShowcase({ loginMessage = 'Her zaman daha ileri', accentColor = '#58c8f4' }: { loginMessage?: string; accentColor?: string }) {
  return (
    <aside
      aria-label="BANPAN Developer tanıtımı"
      data-animations-enabled="false"
      className="login-showcase relative isolate flex min-h-[440px] flex-col justify-between overflow-hidden bg-[#080b10] px-6 py-7 text-white sm:min-h-[560px] sm:px-10 sm:py-9 lg:sticky lg:top-0 lg:h-screen lg:min-h-[700px] lg:px-12 lg:py-10"
      style={{ '--showcase-accent': accentColor } as CSSProperties}
    >
      <video className="showcase-bg-video" autoPlay muted loop playsInline preload="metadata" poster="/images/login-video/login-showcase-poster.jpg" aria-hidden="true" tabIndex={-1}>
        <source src="/videos/login-showcase.mp4" type="video/mp4" />
      </video>
      <div className="showcase-watermark" aria-hidden="true">
        {watermarkRows.map((row) => <p key={row}>BANPAN Developer <span>·</span> BANPAN Developer <span>·</span> BANPAN Developer</p>)}
      </div>
      <div className="showcase-dragon" aria-hidden="true"><img src={dragonUrl} alt="" /></div>
      <div className="showcase-grid" aria-hidden="true" />
      <div className="relative z-10 flex items-center justify-between gap-4">
        <BanpanWordmark inverse />
        <span className="thinking-indicator"><span className="thinking-dot" /> THINKING · DAİMA AKTİF</span>
      </div>
      <div className="login-showcase-stage" aria-label="BANPAN Developer karakter ve ejderha görseli">
        <div className="login-portrait-frame"><img src={characterUrl} alt="BANPAN Store Go giriş ekranındaki anime karakteri" className="login-portrait" /></div>
        <div className="login-stage-side">
          <figure className="login-dragon-frame">
            <img src={dragonUrl} alt="BANPAN Developer ejderha logosu" className="login-dragon" />
            <figcaption>BANPAN Developer</figcaption>
          </figure>
          <div className="login-car-card" aria-hidden="true"><CarFront /><span>YOL AÇIK <b>→</b></span></div>
        </div>
        <span className="login-stage-label">BANPAN / NEXT UNIVERSE</span>
      </div>
      <div className="relative z-10 mt-4 max-w-2xl">
        <p className="text-[11px] font-extrabold uppercase tracking-[.24em] text-[var(--showcase-accent)] sm:text-xs">Düşünüyorum. Üretiyorum. İlerliyorum.</p>
        <h2 className="mt-3 max-w-[32rem] text-3xl font-black leading-[1.02] tracking-[-.055em] sm:text-4xl xl:text-5xl">{loginMessage}</h2>
        <div className="mt-5 grid gap-2 sm:grid-cols-3 sm:gap-3">
          {features.map(({ icon: Icon, title, copy }) => (
            <article key={title} className="login-feature-card rounded-2xl border border-white/15 bg-[#090d17]/70 p-3 backdrop-blur-md sm:p-4">
              <span className="mb-2 inline-flex size-8 items-center justify-center rounded-xl login-feature-icon text-[var(--showcase-accent)] sm:mb-3 sm:size-9"><Icon aria-hidden="true" className="size-4" /></span>
              <h3 className="text-[10px] font-extrabold leading-4 text-white sm:text-xs">{title}</h3>
              <p className="mt-1 text-[11px] leading-4 text-white/60">{copy}</p>
            </article>
          ))}
        </div>
      </div>
      <p className="relative z-10 mt-5 border-t border-white/20 pt-3 text-[10px] font-bold uppercase tracking-[.18em] text-white/55">BANPAN Developer · Evreni Anlamak</p>
    </aside>
  )
}
