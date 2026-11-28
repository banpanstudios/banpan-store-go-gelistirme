'use client'

const slides = [
  { eyebrow: 'Tek merkez. Sınırsız üretim.', title: 'Uygulamalar dünyasına hoş geldin.', copy: 'Favori uygulamalarını keşfet, güvenle indir ve kendi uygulamanı yayınla.' },
  { eyebrow: 'Keşfet. Üret. Paylaş.', title: 'Fikrin bir sonraki favori olabilir.', copy: 'BANPAN Store Go ile üreticileri ve güçlü araçları tek bir akışta buluştur.' },
  { eyebrow: 'Geliştiriciler için tasarlandı.', title: 'Üretimini dünyaya aç.', copy: 'Uygulamanı gönder, yöneticinin onayından sonra güvenle yayınla.' },
]

export function LoginShowcase() {
  return (
    <div
      className="login-showcase relative isolate flex min-h-[360px] flex-col justify-between overflow-hidden bg-[#071326] bg-cover bg-center p-8 text-white sm:min-h-[460px] sm:p-12 lg:sticky lg:top-0 lg:h-screen lg:min-h-[720px] lg:p-14 xl:p-20"
      style={{ backgroundImage: "linear-gradient(180deg, rgb(3 10 24 / .48), rgb(3 10 24 / .3)), url('https://hebbkx1anhila5yf.public.blob.vercel-storage.com/3-aeyTdWalbsgRugOjdYGLoi21v287lY.png')" }}
    >
      <div className="relative z-10">
        <div className="mb-10 flex flex-col items-start gap-1 text-white">
          <span className="text-xs font-bold uppercase tracking-[.28em] text-white/75">BANPAN Inc</span>
          <span className="text-lg font-semibold tracking-wide">BANPAN Store Go</span>
        </div>
        <div className="showcase-slides" aria-label="BANPAN Store Go tanıtımı">
          {slides.map((slide) => (
            <div className="showcase-slide" key={slide.title}>
              <p className="max-w-sm text-sm font-medium uppercase tracking-[.2em] text-[#a9bdff]">{slide.eyebrow}</p>
              <h1 className="mt-5 max-w-sm text-4xl font-semibold leading-[1.08] tracking-[-.05em] sm:text-5xl">{slide.title}</h1>
              <p className="mt-6 max-w-sm text-base leading-7 text-white/70">{slide.copy}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="relative z-10 flex items-center gap-3 text-sm text-white/60">
        <span className="flex -space-x-2" aria-hidden="true"><span className="size-7 rounded-full border-2 border-[#111a46] bg-[#f97316]" /><span className="size-7 rounded-full border-2 border-[#111a46] bg-[#a78bfa]" /><span className="size-7 rounded-full border-2 border-[#111a46] bg-[#38bdf8]" /></span>
        <span>Üreticilerin seçtiği mağaza deneyimi</span>
      </div>
    </div>
  )
}
