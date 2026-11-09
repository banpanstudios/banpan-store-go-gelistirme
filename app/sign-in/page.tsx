import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { FloatingAppLogos } from '@/components/floating-app-logos'

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-[#172033]">
      <header className="border-b border-[#e5e5e5] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center gap-5 px-5 py-4 lg:px-10">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 text-[17px] font-semibold tracking-[-.03em]" aria-label="BANPAN Store Go ana sayfa">
            <span className="flex size-8 items-center justify-center overflow-hidden bg-[#111827]"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Ea4zavAJYnAeQUnHKxVflyQ0G7jQqI.png" alt="" className="size-7 object-contain" /></span>
            <span>BANPAN <span className="font-normal text-[#666]">Store Go</span></span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-[#505050] lg:flex" aria-label="Mağaza bölümleri"><Link href="/" className="border-b-2 border-[#0067b8] pb-1 text-[#0067b8]">Ana sayfa</Link><Link href="/#apps" className="pb-1 hover:text-[#0067b8]">Uygulamalar</Link><Link href="/developer" className="pb-1 hover:text-[#0067b8]">Geliştiriciler</Link><Link href="/" className="pb-1 hover:text-[#0067b8]">Hakkında</Link></nav>
          <div className="ml-auto hidden max-w-xl flex-1 items-center rounded-full border border-[#8a8a8a] bg-white px-4 py-2.5 md:flex"><span className="mr-3 text-lg text-[#666]" aria-hidden="true">⌕</span><span className="text-sm text-[#666]">Uygulama, oyun ve daha fazlasını ara</span></div>
          <span className="hidden text-sm font-semibold text-[#333] sm:block">Kullanıcı girişi</span>
          <span className="flex size-9 items-center justify-center rounded-full border border-[#d5d5d5] bg-[#fafafa] text-sm font-bold">B</span>
        </div>
      </header>
      <section className="mx-auto flex min-h-[calc(100vh-73px)] max-w-[1440px] items-center justify-center px-5 py-12 lg:px-10">
        <div className="grid w-full max-w-5xl overflow-hidden bg-white shadow-[0_10px_40px_rgba(0,0,0,0.09)] lg:grid-cols-[.9fr_1.1fr]">
          <div className="relative isolate flex min-h-[520px] flex-col justify-between overflow-hidden bg-[#101b3d] p-8 text-white sm:p-12"><FloatingAppLogos /><div className="relative z-10"><div className="mb-10 flex items-center gap-2 text-sm font-semibold tracking-wide text-white/80"><span className="flex size-8 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/20">B</span> BANPAN Store Go</div><p className="max-w-sm text-sm font-medium uppercase tracking-[.2em] text-[#9eb4ff]">Tek merkez. Sınırsız üretim.</p><h1 className="mt-5 max-w-sm text-4xl font-semibold leading-[1.08] tracking-[-.05em] sm:text-5xl">Uygulamalar dünyasına hoş geldin.</h1><p className="mt-6 max-w-sm text-base leading-7 text-white/65">Favori uygulamalarını keşfet, güvenle indir ve kendi uygulamanı yayınla.</p></div><div className="relative z-10 flex items-center gap-3 text-sm text-white/60"><span className="flex -space-x-2"><span className="size-7 rounded-full border-2 border-[#101b3d] bg-[#f97316]" /><span className="size-7 rounded-full border-2 border-[#101b3d] bg-[#a78bfa]" /><span className="size-7 rounded-full border-2 border-[#101b3d] bg-[#38bdf8]" /></span><span>Üreticilerin seçtiği mağaza deneyimi</span></div></div>
          <div className="p-8 sm:p-12 lg:p-14"><div role="alert" className="mb-6 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm leading-6 text-sky-900"><strong>Güncelleme 08/11/2026:</strong> BANPAN Store Go ayarları güncellendi. <Link href="/rules" className="font-bold underline">Kurallar sayfasını</Link> ve <a href="https://banpansoftware.com/ma%C4%9Faza-yard%C4%B1mlar%C4%B1" target="_blank" rel="noreferrer" className="font-bold underline">mağaza yardımlarını</a> kontrol edin.</div><p className="text-sm font-semibold text-[#0067b8]">Oturum aç</p><h2 className="mt-2 text-3xl font-semibold tracking-[-.03em]">Hesabına devam et</h2><p className="mt-3 text-sm leading-6 text-[#666]">Uygulamaları keşfetmek ve indirmek için kullanıcı hesabınla giriş yap.</p><div className="mt-7 rounded-sm border border-[#e1e1e1] bg-[#fafafa] p-5"><AuthForm mode="sign-in" /></div><p className="mt-5 text-center text-sm text-[#666]">Hesabın yok mu? <Link href="/sign-up" className="font-semibold text-[#0067b8] underline underline-offset-4">Kayıt ol</Link></p><div className="my-8 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-[#777]"><span className="h-px flex-1 bg-[#dedede]" /> Geliştirici erişimi <span className="h-px flex-1 bg-[#dedede]" /></div><div className="grid gap-3 sm:grid-cols-2"><Link href="/developer/login" className="flex items-center justify-center rounded-sm bg-[#0067b8] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#005a9e]">Geliştirici girişi</Link><Link href="/admin/login" className="flex items-center justify-center rounded-sm border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">Yönetici girişi</Link><Link href="/developer" className="flex items-center justify-center rounded-sm border border-[#0067b8] px-4 py-3 text-sm font-semibold text-[#0067b8] transition hover:bg-[#f0f8ff]">Geliştirici ol</Link></div></div>
        </div>
      </section>
    </main>
  )
}
