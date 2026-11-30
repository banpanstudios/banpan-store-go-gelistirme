import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'

export default async function SignUp() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6f8fb] p-6 text-[#101827]">
      <section className="w-full max-w-md rounded-3xl border border-[#dce3ed] bg-white p-8 shadow-[0_24px_70px_-45px_rgba(23,32,51,.4)] sm:p-10">
        <Link href="/" className="text-sm font-extrabold tracking-tight" aria-label="BANPAN Store Go ana sayfa">
          BANPAN <span className="text-[#1769e0]">Store Go</span>
        </Link>
        <p className="mt-12 inline-flex rounded-full border border-[#dce6f5] bg-[#f8fbff] px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-[#1769e0]">Geliştirici hesabı</p>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-[#090b10]">Hesabınızı oluşturun.</h1>
        <p className="mb-8 mt-2 text-sm font-medium leading-6 text-[#536178]">BANPAN Store Go ile uygulamalarınızı güvenle yayınlamaya başlayın.</p>
        <AuthForm mode="sign-up" />
        <p className="mt-6 text-center text-sm font-medium text-[#536178]">Zaten hesabınız var mı? <Link href="/sign-in" className="font-extrabold text-[#1769e0] underline underline-offset-4">Giriş yapınız</Link></p>
      </section>
    </main>
  )
}
