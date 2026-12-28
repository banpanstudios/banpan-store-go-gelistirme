import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { LoginShowcase } from '@/components/login-showcase'
import { BanpanWordmark } from '@/components/banpan-brand'
import { getStoreHomeHref, getStoreSignInHref } from '@/lib/portal-links'

export default async function DeveloperLoginPage() {
  const storeHomeHref = await getStoreHomeHref()
  const storeSignInHref = await getStoreSignInHref()

  return (
    <main data-animations-enabled="false" className="min-h-screen bg-[#f7f7f5] text-[#17191d] lg:grid lg:min-h-screen lg:grid-cols-[1.08fr_.92fr]">
      <LoginShowcase />
      <section className="relative flex min-h-screen flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
        <Link href={storeHomeHref} className="absolute left-6 top-6 sm:left-12 sm:top-8 lg:left-14 xl:left-20" aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark /></Link>
        <div className="mx-auto w-full max-w-md pt-16">
          <Link href={storeSignInHref} className="mb-5 inline-flex text-xs font-bold text-[#777b83] transition hover:text-[#d52d3e]">← Kullanıcı gerişine dönün.</Link>
          <p className="mb-5 inline-flex rounded-full border border-[#f1d4d7] bg-white px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#c52b3a]">Geliştirici merkezi</p>
          <h1 className="text-4xl font-black tracking-[-.055em] text-[#111319] sm:text-5xl">DeveLoper Grişine Hoş Geldiniz</h1>
          <p className="mt-3 text-sm font-medium leading-6 text-[#686c74]">Oturum açtığınız hesabı kullanın aynı zamanda şifresini. | ! Dikkat: Hesabınız kişisel hesab yerine geliştirici hesabı olur. Lütfen yeni hesap açmayı tercih edin. *Önerilir.</p>
          <div className="mt-7 rounded-[1.75rem] border border-[#e5e4e1] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,25,29,.32)] sm:p-8"><AuthForm mode="sign-in" redirectTo="/developer/panel" /></div>
          <p className="mt-6 text-center text-sm text-[#686c74]">Henüz başvurmadınız mı? <Link href="/developer" className="font-bold text-[#d52d3e] underline underline-offset-4">Geliştirici ol</Link></p>
        </div>
      </section>
    </main>
  )
}
