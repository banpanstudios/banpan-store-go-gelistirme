import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { LoginShowcase } from '@/components/login-showcase'
import { BanpanWordmark } from '@/components/banpan-brand'
import { db } from '@/lib/db'
import { adminSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')
  const [settings] = await db.select({ loginMessage: adminSettings.loginMessage, storeAccent: adminSettings.storeAccent }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)

  return (
    <main data-animations-enabled="false" className="min-h-screen bg-[#f7f7f5] text-[#17191d] lg:grid lg:min-h-screen lg:grid-cols-[1.08fr_.92fr]">
      <LoginShowcase loginMessage={settings?.loginMessage} accentColor={settings?.storeAccent} />
      <section className="relative flex min-h-screen flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
        <Link href="/" className="absolute left-6 top-6 sm:left-12 sm:top-8 lg:left-14 xl:left-20" aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark /></Link>
        <div className="mx-auto w-full max-w-md pt-16">
          <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#f1d4d7] bg-white px-3 py-1.5 text-[10px] font-extrabold tracking-[.16em] text-[#c52b3a]"><span className="size-1.5 rounded-full bg-[#ed3447]" /> BANPAN Hesaplar Merkezi</p>
          <h1 className="text-4xl font-black tracking-[-.055em] text-[#111319] sm:text-5xl">Tekrar hoş geldiniz.</h1>
          <p className="mt-3 text-sm font-medium leading-6 text-[#686c74]">BANPAN Hesabınızla giriş yapın.</p>
          <div className="mt-7 rounded-[1.75rem] border border-[#e5e4e1] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,25,29,.32)] sm:p-8">
            <div className="mb-6"><h2 className="text-lg font-extrabold tracking-tight text-[#17191d]">Giriş bilgileri</h2><p className="mt-1 text-sm font-medium text-[#777b83]">E-posta adresin ve parolanla devam et.</p></div>
            <AuthForm mode="sign-in" />
            <p className="mt-4 text-center text-sm font-semibold"><Link href="/forgot-password" className="text-[#c52b3a] underline underline-offset-4">Parolamı unuttum</Link></p>
            <p className="mt-6 text-center text-sm font-medium text-[#686c74]">Hesabın yok mu? <Link href="/sign-up" className="font-extrabold text-[#d52d3e] underline underline-offset-4">Kayıt oluştur</Link></p>
          </div>
          <div className="mt-7">
            <div className="flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#858890]"><span className="h-px flex-1 bg-[#deddd9]" /> YÖNETİCİ ERİŞİMİ <span className="h-px flex-1 bg-[#deddd9]" /></div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <Link href="/developer/login" className="rounded-xl border border-[#e3e1dd] bg-white px-3 py-3 text-center text-xs font-bold text-[#383b41] transition hover:border-[#ed3447] hover:text-[#c52b3a]">Geliştirici hesabı</Link>
              <Link href="/admin/login/redirect" className="rounded-xl border border-[#e3e1dd] bg-white px-3 py-3 text-center text-xs font-bold text-[#383b41] transition hover:border-[#ed3447] hover:text-[#c52b3a]">Yönetici hesabı</Link>
              <Link href="/developer" className="rounded-xl bg-[#ed3447] px-3 py-3 text-center text-xs font-extrabold text-white transition hover:bg-[#d52d3e] sm:col-span-2">Geliştirici programına başvur <span aria-hidden="true">→</span></Link>
            </div>
          </div>
          <p className="mt-7 text-center text-xs font-medium leading-5 text-[#858890]">Devam ederek BANPAN Store Go kullanım koşullarını kabul etmiş olursun.</p>
        </div>
      </section>
    </main>
  )
}
