import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')

  return (
    <main className="relative min-h-screen overflow-hidden bg-white text-slate-950">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_8%_12%,rgba(168,85,247,0.16),transparent_30%),radial-gradient(circle_at_92%_82%,rgba(59,130,246,0.16),transparent_32%)]" aria-hidden="true" />
      <div className="login-grid absolute inset-0 opacity-25" aria-hidden="true" />
      <div className="absolute -left-32 top-1/4 size-96 rounded-full bg-fuchsia-300/25 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-32 bottom-0 size-[28rem] rounded-full bg-blue-300/25 blur-3xl" aria-hidden="true" />
      <section className="relative z-10 grid min-h-screen w-full lg:grid-cols-[1.08fr_.92fr]">
        <div className="flex min-h-[620px] flex-col justify-between bg-gradient-to-br from-slate-950 via-indigo-950 to-purple-950 p-8 text-white sm:p-12 lg:p-16">
          <Link href="/" className="flex w-fit items-center gap-3 text-sm font-bold tracking-tight text-white/85 transition hover:text-white">
            <span className="flex size-9 items-center justify-center overflow-hidden rounded-xl bg-[#101827] ring-1 ring-white/20"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-Ea4zavAJYnAeQUnHKxVflyQ0G7jQqI.png" alt="BANPAN Store Go logosu" className="size-8 object-contain" /></span>
            <span>BANPAN <span className="text-fuchsia-300">Store Go</span></span>
          </Link>
          <div>
            <p className="mb-5 text-xs font-bold uppercase tracking-[0.22em] text-fuchsia-300">BANPAN Corporation</p>
            <div className="perspective-title" aria-label="BANPAN Store Go">
              <div className="three-d-title">BANPAN</div>
              <div className="three-d-subtitle">STORE GO</div>
            </div>
            <p className="mt-8 max-w-md text-lg leading-8 text-white/65">Uygulamalarını keşfet, hesabını yönet ve dijital dünyana güvenle devam et.</p>
            <div className="mt-8 grid max-w-md gap-3 text-sm text-white/70 sm:grid-cols-2">
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4"><strong className="block text-white">Güvenli erişim</strong><span className="mt-1 block">Hesabın için korumalı giriş.</span></div>
              <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4"><strong className="block text-white">Tek merkez</strong><span className="mt-1 block">Tüm mağaza deneyimin burada.</span></div>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-white/45"><span className="size-2 rounded-full bg-[#b7d89f] shadow-[0_0_18px_#b7d89f]" /> Dijital keşfin yeni adresi</div>
        </div>
        <div className="bg-white p-8 text-slate-950 sm:p-12 lg:p-14">
          <div className="mb-8 flex items-center justify-between gap-4">
            <div><p className="text-sm font-bold uppercase tracking-[0.16em] text-indigo-600">Hoş geldin</p><h1 className="mt-3 text-3xl font-bold tracking-tight">Tekrar hoş geldin.</h1><p className="mt-2 text-muted-foreground">BANPAN Store Go mağazana güvenli şekilde devam et.</p></div>
            <span className="hidden size-12 items-center justify-center rounded-2xl bg-[#e5f0df] text-xl font-black text-[#385d36] sm:flex">B</span>
          </div>
          <div className="mb-4 rounded-2xl border border-[#dce8d7] bg-[#f7fbf5] p-4"><p className="text-sm font-bold text-[#385d36]">Normal kullanıcı girişi</p><p className="mt-1 text-xs leading-5 text-[#667263]">Uygulamaları keşfetmek ve indirmek için.</p></div><AuthForm mode="sign-in" />
          <p className="mt-6 text-center text-sm text-muted-foreground">Hesabın yok mu? <Link href="/sign-up" className="font-semibold text-[#385d36] underline underline-offset-4">Kayıt ol</Link></p>
          <div className="my-8 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-[#82907f]"><span className="h-px flex-1 bg-[#dce8d7]" /> Hesap türünü seç <span className="h-px flex-1 bg-[#dce8d7]" /></div>
          <div className="grid gap-3 sm:grid-cols-2"><Link href="/developer/login" className="flex flex-col items-center justify-center rounded-xl bg-gradient-to-r from-fuchsia-600 to-indigo-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-500/20 transition hover:from-fuchsia-700 hover:to-indigo-700"><span>Geliştirici girişi</span><span className="mt-1 text-[11px] font-medium text-white/75">Uygulama yayınlamak için</span></Link><Link href="/developer" className="flex items-center justify-center rounded-xl border border-[#cbdcc5] px-4 py-3 text-sm font-bold text-[#385d36] transition hover:bg-[#eaf3e5]">Geliştirici olmak istiyorum</Link></div>
        </div>
      </section>
    </main>
  )
}
