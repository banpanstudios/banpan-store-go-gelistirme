import { BadgeCheck, Code2, ShieldCheck } from 'lucide-react'

const features = [
  { icon: ShieldCheck, title: 'Güvenli erişim', copy: 'Hesabınız için korumalı giriş seçenekleri.' },
  { icon: Code2, title: 'Üretici araçları', copy: 'Uygulamalarınızı tek merkezden yönetin.' },
  { icon: BadgeCheck, title: 'Kontrollü yayın', copy: 'İnceleme sonrası güvenilir mağaza deneyimi.' },
]

export function LoginShowcase() {
  return (
    <aside
      aria-label="BANPAN Store Go özellikleri"
      className="login-showcase relative isolate flex min-h-[420px] flex-col justify-between overflow-hidden bg-[#071326] bg-cover bg-center p-8 text-white sm:min-h-[500px] sm:p-12 lg:sticky lg:top-0 lg:h-screen lg:min-h-[720px] lg:p-14 xl:p-20"
      style={{ backgroundImage: "linear-gradient(90deg, rgb(3 10 24 / .64) 0%, rgb(3 10 24 / .42) 48%, rgb(3 10 24 / .12) 100%), url('https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png')", backgroundPosition: 'center, 8% center' }}
    >
      <div className="relative z-10">
        <div className="mb-12 flex flex-col items-start gap-1 text-white">
          <span className="text-xs font-bold uppercase tracking-[.28em] text-white/75">BANPAN Inc</span>
          <span className="text-lg font-bold tracking-wide">BANPAN Store Go</span>
        </div>
        <div className="max-w-xl" aria-label="BANPAN Store Go tanıtımı">
          <p className="text-xs font-bold uppercase tracking-[.22em] text-[#b9cbff] sm:text-sm">Güvenilir uygulama ekosistemi</p>
          <h2 className="mt-5 max-w-[22rem] text-4xl font-black leading-[1.04] tracking-[-.05em] sm:text-5xl xl:text-6xl">Uygulamaları güvenle keşfedin.</h2>
          <p className="mt-5 max-w-sm text-base font-medium leading-7 text-white/80 sm:text-lg">Keşif, yayın ve hesap yönetimi için tasarlanmış tek bir kurumsal platform.</p>
        </div>
        <div className="mt-9 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-1 xl:grid-cols-3">
          {features.map(({ icon: Icon, title, copy }) => (
            <article key={title} className="rounded-2xl border border-white/15 bg-white/[.08] p-3 backdrop-blur-md sm:p-4">
              <span className="mb-2 inline-flex size-9 items-center justify-center rounded-xl bg-white/10 text-[#c7d5ff] sm:mb-4 sm:size-10">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <h3 className="text-[11px] font-extrabold leading-4 text-white sm:text-sm">{title}</h3>
              <p className="mt-1 hidden text-xs leading-5 text-white/70 sm:block">{copy}</p>
            </article>
          ))}
        </div>
      </div>
      <div className="relative z-10 mt-8 border-t border-white/15 pt-5 text-sm font-medium text-white/75">
        Hesap, geliştirici ve yönetim araçları tek platformda.
      </div>
    </aside>
  )
}
