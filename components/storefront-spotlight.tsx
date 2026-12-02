import Image from 'next/image'
import Link from 'next/link'
import { ArrowDownRight, ArrowRight, Gamepad2, Sparkles } from 'lucide-react'

export function StorefrontSpotlight({ appCount }: { appCount: number }) {
  return (
    <section aria-labelledby="storefront-title" className="relative isolate mt-8 min-h-[27rem] overflow-hidden rounded-[1.75rem] border border-white/10 bg-[#101115] sm:min-h-[31rem]">
      <Image
        src="/images/store-spotlight.png"
        alt=""
        fill
        priority
        sizes="(max-width: 1024px) 100vw, 1200px"
        className="-z-20 object-cover object-center"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#090a0d] via-[#090a0d]/85 to-[#090a0d]/10" aria-hidden="true" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#090a0d]/75 via-transparent to-[#090a0d]/10" aria-hidden="true" />
      <div className="flex min-h-[27rem] flex-col justify-between p-6 sm:min-h-[31rem] sm:p-10 lg:p-12">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-[#83dcff]">
          <Sparkles aria-hidden="true" className="size-4" /> BANPAN Store Go
        </div>
        <div className="max-w-xl pb-2">
          <p className="mb-3 text-sm font-semibold text-white/70">Uygulama ve oyun keşfinin yeni adresi</p>
          <h1 id="storefront-title" className="max-w-lg text-4xl font-black leading-[1.02] tracking-[-.05em] text-white sm:text-5xl lg:text-6xl">
            Sevdiğin dünyalar, tek mağazada.
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-white/75 sm:text-base sm:leading-7">
            Oyunları keşfet, güvenilir uygulamaları indir ve her adımda Crex puanı biriktir.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link href="/games" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#45c8f5] px-5 text-sm font-bold text-[#07121a] transition hover:bg-[#78d8fb]">
              <Gamepad2 aria-hidden="true" className="size-4" /> Oyunları keşfet <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link href="/apps" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/10">
              Uygulamalara göz at <ArrowDownRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <p className="mt-5 text-xs font-medium text-white/55">{appCount} topluluk uygulaması · Crex ile ödüller</p>
        </div>
      </div>
    </section>
  )
}
