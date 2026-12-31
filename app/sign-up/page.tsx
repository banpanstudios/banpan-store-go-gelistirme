import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { AuthVideoShell } from '@/components/auth-video-shell'

function safeRedirectPath(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
  return value
}

export default async function SignUp({ searchParams }: { searchParams: Promise<{ callbackURL?: string | string[] }> }) {
  const query = await searchParams
  const redirectTo = safeRedirectPath(query.callbackURL)
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect(redirectTo)

  return (
    <AuthVideoShell
      title="Yeni bir BANPAN hesabı açın."
      eyebrow="BANPAN Hesabı"
      copy="BANPAN Store Go'da hesabınızı oluşturun ve mağazayı keşfedin."
      points={['Ücretsiz hesap, tek parola', 'Authenticator ve desenle korunan giriş', 'Crex puanları ve sponsorlu reklamlar']}
    >
      <section className="auth-video-card" aria-labelledby="signup-title">
        <p className="auth-card-badge"><span aria-hidden="true" /> BANPAN HESABI</p>
        <h2 id="signup-title" className="text-3xl font-black tracking-[-.04em] text-white sm:text-4xl">Hesabınızı oluşturun.</h2>
        <div className="mt-6">
          <AuthForm mode="sign-up" redirectTo={redirectTo} tone="glass" socialProviders={process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? ['google'] : []} />
          <p className="mt-6 text-center text-sm font-medium text-white/75">Zaten hesabın var mı? <Link href={redirectTo === '/' ? '/sign-in' : `/sign-in?callbackURL=${encodeURIComponent(redirectTo)}`} className="auth-card-link font-extrabold">Giriş yap</Link></p>
        </div>
        <p className="mt-5 text-center text-xs font-medium leading-5 text-white/60">Devam ederek BANPAN Store Go kullanım koşullarını kabul etmiş olursun.</p>
      </section>
    </AuthVideoShell>
  )
}
