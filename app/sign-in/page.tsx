import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { AuthVideoShell } from '@/components/auth-video-shell'
import { db } from '@/lib/db'
import { adminSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

function safeRedirectPath(value: string | string[] | undefined) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/'
  return value
}

export default async function SignIn({ searchParams }: { searchParams: Promise<{ callbackURL?: string | string[] }> }) {
  const query = await searchParams
  const redirectTo = safeRedirectPath(query.callbackURL)
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect(redirectTo)
  const [settings] = await db.select({ loginMessage: adminSettings.loginMessage }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  const loginMessage = settings?.loginMessage ?? 'Her zaman daha ileri'

  return (
    <AuthVideoShell
      title={loginMessage}
      copy="İndirilmer, bağımsız uygulamalar, popüler ve istediğiniz herşeye varana kadar."
      points={['Güvenli giriş ve korumalı hesap', 'Crex puanları ve sponsorlu reklamlar', 'Geliştiriciler için yayıncı stüdyosu', 'Her ne arıyorsan burada fazlası ile var']}
    >
      <section className="auth-video-card" aria-labelledby="signin-title">
        <p className="auth-card-badge"><span aria-hidden="true" /> BANPAN Hesaplar Merkezi</p>
        <h2 id="signin-title" className="text-3xl font-black tracking-[-.04em] text-white sm:text-4xl">Tekrar hoş geldiniz.</h2>
        <p className="mt-2 text-sm font-medium leading-6 text-white/75">BANPAN Hesabınızla giriş yapın.</p>
        <div className="mt-6">
          <div className="mb-5"><h3 className="text-lg font-extrabold tracking-tight text-white">Giriş bilgileri</h3><p className="mt-1 text-sm font-medium text-white/65">E-posta adresin ve parolanla devam et.</p></div>
          <AuthForm mode="sign-in" redirectTo={redirectTo} tone="glass" socialProviders={process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET ? ['google'] : []} />
          <p className="mt-4 text-center text-sm font-semibold"><Link href="/forgot-password" className="auth-card-link">Parolamı unuttum</Link></p>
          <p className="mt-5 text-center text-sm font-medium text-white/75">Hesabın yok mu? <Link href="/sign-up" className="auth-card-link font-extrabold">Kayıt oluştur</Link></p>
        </div>
        <div className="mt-6 border-t border-white/20 pt-5">
          <div className="flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-white/60"><span className="h-px flex-1 bg-white/20" /> YÖNETİCİ ERİŞİMİ <span className="h-px flex-1 bg-white/20" /></div>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Link href="/developer/login" className="auth-card-ghost">Geliştirici hesabı</Link>
            <Link href="/admin/login/redirect" className="auth-card-ghost">Yönetici hesabı</Link>
            <Link href="/developer" className="auth-card-solid sm:col-span-2">Geliştirici programına başvur <span aria-hidden="true">→</span></Link>
          </div>
        </div>
        <p className="mt-5 text-center text-xs font-medium leading-5 text-white/60">Devam ederek BANPAN Store Go kullanım koşullarını kabul etmiş olursun.</p>
      </section>
    </AuthVideoShell>
  )
}
