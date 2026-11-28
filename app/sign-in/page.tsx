import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { LoginShowcase } from '@/components/login-showcase'

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')

  return (
    <main className="min-h-screen bg-[#f7f9fc] text-[#172033] lg:grid lg:min-h-screen lg:grid-cols-[1.08fr_.92fr]">
      <LoginShowcase />
      <section className="relative flex min-h-screen flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
        <Link href="/" className="absolute left-6 top-6 inline-flex items-center gap-3 text-sm font-bold tracking-tight sm:left-12 sm:top-8 lg:left-14 xl:left-20" aria-label="BANPAN Store Go ana sayfa">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[#1769e0] text-lg text-white shadow-lg shadow-blue-200">B</span>
          <span className="flex flex-col leading-tight"><span className="text-[10px] font-bold uppercase tracking-[.2em] text-[#718096]">BANPAN Inc</span><span>BANPAN Store Go</span></span>
        </Link>
        <div className="mx-auto w-full max-w-md pt-16">
          <div className="mb-7 inline-flex items-center rounded-full border border-[#dce6f5] bg-white px-3 py-1.5 text-xs font-bold text-[#1769e0]">GÜVENLİ HESAP ERİŞİMİ</div>
          <h1 className="text-4xl font-black tracking-[-.055em] sm:text-5xl">Tekrar hoş geldin.</h1>
          <p className="mt-3 text-base leading-7 text-[#68768a]">Uygulamalarını keşfetmek ve hesabına devam etmek için giriş yap.</p>
          <div className="mt-8 rounded-[1.75rem] border border-[#e3e9f1] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,32,51,.4)] sm:p-8">
            <AuthForm mode="sign-in" />
            <p className="mt-6 text-center text-sm text-[#718096]">Hesabın yok mu? <Link href="/sign-up" className="font-bold text-[#1769e0] underline underline-offset-4">Kayıt ol</Link></p>
          </div>
          <div className="mt-8">
            <div className="flex items-center gap-3 text-xs font-bold uppercase tracking-wider text-[#97a2b3]"><span className="h-px flex-1 bg-[#e1e7ef]" /> YÖNETİM ERİŞİMİ <span className="h-px flex-1 bg-[#e1e7ef]" /></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link href="/developer/login" className="rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-center text-sm font-semibold text-[#536178] transition hover:border-[#1769e0] hover:text-[#1769e0]">Geliştirici girişi</Link>
              <Link href="/admin/login" className="rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-center text-sm font-semibold text-[#536178] transition hover:border-[#1769e0] hover:text-[#1769e0]">Yönetici girişi</Link>
              <Link href="/developer" className="sm:col-span-2 rounded-xl bg-[#eaf2ff] px-4 py-3 text-center text-sm font-bold text-[#1769e0] transition hover:bg-[#dfebff]">Geliştirici programına katıl <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <p className="mt-8 text-center text-xs text-[#a0aaba]">Giriş yaparak BANPAN Store Go kullanım koşullarını kabul etmiş olursun.</p>
        </div>
      </section>
    </main>
  )
}
