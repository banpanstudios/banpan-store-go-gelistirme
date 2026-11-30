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
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#dce6f5] bg-white px-3 py-1.5 text-xs font-extrabold tracking-wide text-[#1769e0]">
            <span aria-hidden="true" className="size-2 rounded-full bg-[#1769e0]" /> GÜVENLİ HESAP ERİŞİMİ
          </div>
          <h1 className="text-4xl font-black tracking-[-.055em] text-[#090b10] sm:text-5xl">Hoş geldiniz.</h1>
          <p className="mt-3 text-base font-medium leading-7 text-[#536178]">Hesabınıza güvenli biçimde devam etmek için lütfen giriş yapınız.</p>
          <div className="mt-8 rounded-[1.75rem] border border-[#dce3ed] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,32,51,.4)] sm:p-8">
            <div className="mb-6">
              <h2 className="text-lg font-extrabold tracking-tight text-[#101827]">Hesap bilgileri</h2>
              <p className="mt-1 text-sm font-medium text-[#68768a]">Kayıtlı e-posta adresiniz ve parolanızla devam edin.</p>
            </div>
            <AuthForm mode="sign-in" />
            <p className="mt-6 text-center text-sm font-medium text-[#536178]">Hesabınız yok mu? <Link href="/sign-up" className="font-extrabold text-[#1769e0] underline underline-offset-4">Kayıt oluşturun</Link></p>
          </div>
          <div className="mt-8">
            <div className="flex items-center gap-3 text-xs font-extrabold uppercase tracking-wider text-[#7c8798]"><span className="h-px flex-1 bg-[#d8e0ea]" /> YÖNETİCİ ERİŞİMİ <span className="h-px flex-1 bg-[#d8e0ea]" /></div>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Link href="/developer/login" className="rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-center text-sm font-bold text-[#263246] transition hover:border-[#1769e0] hover:text-[#1769e0]">Geliştirici hesabı</Link>
              <Link href="/admin/login" className="rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-center text-sm font-bold text-[#263246] transition hover:border-[#1769e0] hover:text-[#1769e0]">Yönetici hesabı</Link>
              <Link href="/developer" className="rounded-xl bg-[#eaf2ff] px-4 py-3 text-center text-sm font-extrabold text-[#1459c7] transition hover:bg-[#dfebff] sm:col-span-2">Geliştirici programına başvurun <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <p className="mt-8 text-center text-xs font-medium leading-5 text-[#7c8798]">Devam ederek BANPAN Store Go kullanım koşullarını kabul etmiş olursunuz.</p>
        </div>
      </section>
    </main>
  )
}
