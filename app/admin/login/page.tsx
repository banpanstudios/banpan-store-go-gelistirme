import { adminLogin } from '@/app/actions/admin'
import { createAdminChallenge } from '@/lib/admin-captcha'
import { AdminImageChallenge } from '@/components/admin-image-challenge'
import { LoginShowcase } from '@/components/login-showcase'
import { BanpanWordmark } from '@/components/banpan-brand'
import Link from 'next/link'

export default async function AdminLogin({ searchParams }: { searchParams: Promise<{ error?: string; returnTo?: string }> }) {
  const params = await searchParams
  const challenge = await createAdminChallenge()
  return (
    <main data-animations-enabled="false" className="min-h-screen bg-[#f7f7f5] text-[#17191d] lg:grid lg:min-h-screen lg:grid-cols-[1.08fr_.92fr]">
      <LoginShowcase />
      <section className="relative flex min-h-screen flex-col justify-center px-6 py-10 sm:px-12 lg:px-14 xl:px-20">
        <Link href="/" className="absolute left-6 top-6 sm:left-12 sm:top-8 lg:left-14 xl:left-20" aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark /></Link>
        <div className="mx-auto w-full max-w-md pt-16">
          <Link href="/sign-in" className="mb-5 inline-flex text-xs font-bold text-[#777b83] transition hover:text-[#d52d3e]">← Kullanıcı girişine dön</Link>
          <p className="mb-5 inline-flex rounded-full border border-[#f1d4d7] bg-white px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[.16em] text-[#c52b3a]">Yönetici erişimi</p>
          <h1 className="text-4xl font-black tracking-[-.055em] text-[#111319] sm:text-5xl">Yönetici girişi.</h1>
          <p className="mt-3 text-sm font-medium leading-6 text-[#686c74]">Bu alan yalnızca BANPAN Store Go yönetici hesabı içindir. Giriş bilgileri güvenli proje ortamında saklanır.</p>
          {params.error && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">Güvenlik kontrolü veya giriş bilgileri hatalı. Yeni kontrolü deneyin.</p>}
          <form action={adminLogin} className="mt-7 flex flex-col gap-4 rounded-[1.75rem] border border-[#e5e4e1] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,25,29,.32)] sm:p-8">
            {params.returnTo && <input type="hidden" name="returnTo" value={params.returnTo} />}
            <label className="grid gap-2 text-sm font-extrabold text-[#17191d]">Yönetici e-postası<input name="email" type="email" required className="h-12 rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#ed3447] focus:ring-4 focus:ring-[#ed3447]/10" autoComplete="username" /></label>
            <label className="grid gap-2 text-sm font-extrabold text-[#17191d]">Güvenlik parolası<input name="password" type="password" required className="h-12 rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold outline-none transition focus:border-[#ed3447] focus:ring-4 focus:ring-[#ed3447]/10" autoComplete="current-password" /></label>
            <AdminImageChallenge token={challenge.token} targetOrder={challenge.targetOrder} pieceOrder={challenge.pieceOrder} />
            <button className="h-12 rounded-xl bg-[#ed3447] text-sm font-extrabold text-white transition hover:bg-[#d52d3e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ed3447]/25">Yönetim paneline giriş yapın</button>
          </form>
        </div>
      </section>
    </main>
  )
}
