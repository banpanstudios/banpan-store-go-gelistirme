import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'

export default function DeveloperLoginPage() {
  return (
    <main className="min-h-screen bg-[#f6f8f3] px-5 py-10 text-[#1d281d] sm:px-8">
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] max-w-md flex-col justify-center">
        <Link href="/sign-in" className="mb-8 text-sm font-semibold text-[#547447] hover:text-[#1d281d]">← Kullanıcı girişine dön</Link>
        <section className="rounded-[2rem] border border-[#dce8d7] bg-white p-7 shadow-[0_24px_70px_-40px_rgba(38,70,36,0.45)] sm:p-9">
          <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#547447]">BANPAN geliştirici merkezi</p>
          <h1 className="mt-3 text-3xl font-black tracking-[-0.04em]">Geliştirici girişi</h1>
          <p className="mt-3 text-sm leading-6 text-[#667263]">Başvuruda kullandığın e-posta ve sana iletilen şifreyle geliştirici paneline giriş yap.</p>
          <div className="mt-7"><AuthForm mode="sign-in" redirectTo="/developer/panel" /></div>
          <p className="mt-6 text-center text-sm text-[#667263]">Henüz başvurmadın mı? <Link href="/developer" className="font-bold text-[#547447]">Geliştirici ol</Link></p>
        </section>
      </div>
    </main>
  )
}
