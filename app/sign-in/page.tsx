import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#101a16] p-6 text-white">
      <div className="login-grid absolute inset-0 opacity-40" aria-hidden="true" />
      <div className="absolute -left-32 top-1/4 size-96 rounded-full bg-[#7ca66b]/20 blur-3xl" aria-hidden="true" />
      <div className="absolute -right-32 bottom-0 size-[28rem] rounded-full bg-[#d5a84b]/10 blur-3xl" aria-hidden="true" />
      <section className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[2rem] border border-white/15 bg-white/[0.08] shadow-2xl shadow-black/30 backdrop-blur-xl lg:grid-cols-[1.05fr_.95fr]">
        <div className="flex min-h-[620px] flex-col justify-between p-8 sm:p-12 lg:p-16">
          <Link href="/" className="w-fit text-sm font-bold tracking-tight text-white/80 hover:text-white">BANPAN <span className="text-[#b7d89f]">Store Go</span></Link>
          <div>
            <div className="perspective-title" aria-label="BANPAN Store Go">
              <div className="three-d-title">BANPAN</div>
              <div className="three-d-subtitle">STORE GO</div>
            </div>
            <p className="mt-8 max-w-md text-lg leading-8 text-white/65">Uygulama dünyana güvenli ve hızlı bir şekilde devam et.</p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.18em] text-white/45"><span className="size-2 rounded-full bg-[#b7d89f] shadow-[0_0_18px_#b7d89f]" /> Dijital keşfin yeni adresi</div>
        </div>
        <div className="bg-[#f8faf6] p-8 text-[#172218] sm:p-12 lg:p-14">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#5b7c4d]">Hoş geldin</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight">Tekrar hoş geldin.</h1>
          <p className="mb-8 mt-2 text-muted-foreground">Hesabınla mağazana devam et.</p>
          <AuthForm mode="sign-in" />
          <p className="mt-6 text-center text-sm text-muted-foreground">Hesabın yok mu? <Link href="/sign-up" className="font-semibold text-[#385d36] underline">Kayıt ol</Link></p>
          <div className="mt-8 grid gap-3 sm:grid-cols-2"><Link href="/developer/login" className="flex items-center justify-center rounded-xl bg-[#385d36] px-4 py-3 text-sm font-bold text-white transition hover:bg-[#2c492c]">Geliştirici girişi</Link><Link href="/developer" className="flex items-center justify-center rounded-xl border border-[#cbdcc5] px-4 py-3 text-sm font-bold text-[#385d36] transition hover:bg-[#eaf3e5]">Geliştirici olmak istiyorum</Link></div>
        </div>
      </section>
    </main>
  )
}
