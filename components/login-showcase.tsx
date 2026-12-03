import { BadgeCheck, Code2, ShieldCheck } from 'lucide-react'
import { BanpanWordmark } from '@/components/banpan-brand'

const features = [
  { icon: ShieldCheck, title: 'Güvenli erişim', copy: 'Hesabınız için korumalı giriş seçenekleri.' },
  { icon: Code2, title: 'Üretici araçları', copy: 'Uygulamalarınızı tek merkezden yönetin.' },
  { icon: BadgeCheck, title: 'Kontrollü yayın', copy: 'İnceleme sonrası güvenilir mağaza deneyimi.' },
]

export function LoginShowcase() {
  return (
    <aside
      aria-label="BANPAN Store Go özellikleri"
      className="login-showcase relative isolate flex min-h-[360px] flex-col justify-between overflow-hidden bg-[#080d19] bg-cover bg-[center_34%] px-7 py-8 text-white sm:min-h-[470px] sm:px-11 sm:py-10 lg:sticky lg:top-0 lg:h-screen lg:min-h-[700px] lg:px-14 lg:py-12"
      style={{ backgroundImage: "linear-gradient(180deg, rgb(4 8 17 / .48) 0%, rgb(4 8 17 / .12) 43%, rgb(4 8 17 / .9) 100%), url('/banpan-auth-hero.png')", backgroundPosition: 'left center' }}
    >
      <div className="pointer-events-none absolute -right-28 -top-28 size-80 rounded-full border-[48px] border-[#ed3447]/30" aria-hidden="true" />
      <div className="relative z-10"><BanpanWordmark inverse /></div>
      <div className="relative z-10 mt-20 max-w-xl">
        <p className="text-[11px] font-extrabold uppercase tracking-[.24em] text-[#ff8490] sm:text-xs">Güvenilir uygulama ekosistemi</p>
        <h2 className="mt-4 max-w-[24rem] text-4xl font-black leading-[1.02] tracking-[-.055em] sm:text-5xl xl:text-6xl">Oyun dünyana güvenle bağlan.</h2>
        <p className="mt-4 max-w-sm text-sm font-medium leading-6 text-white/75 sm:text-base sm:leading-7">Keşif, yayın ve hesap yönetimi için tasarlanmış tek bir kurumsal platform.</p>
        <div className="mt-7 grid grid-cols-3 gap-2 sm:gap-3">
          {features.map(({ icon: Icon, title, copy }) => (
            <article key={title} className="rounded-2xl border border-white/15 bg-[#090d17]/65 p-3 backdrop-blur-md sm:p-4">
              <span className="mb-2 inline-flex size-8 items-center justify-center rounded-xl bg-[#ed3447]/20 text-[#ff9ca5] sm:mb-3 sm:size-9"><Icon aria-hidden="true" className="size-4" /></span>
              <h3 className="text-[10px] font-extrabold leading-4 text-white sm:text-xs">{title}</h3>
              <p className="mt-1 hidden text-[11px] leading-4 text-white/60 sm:block">{copy}</p>
            </article>
          ))}
        </div>
      </div>
      <p className="relative z-10 mt-8 border-t border-white/20 pt-4 text-[10px] font-bold uppercase tracking-[.18em] text-white/55">BANPAN Inc · Güvenle keşfet, birlikte geliştir</p>
    </aside>
  )
}
