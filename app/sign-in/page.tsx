import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { BanpanWordmark } from '@/components/banpan-brand'
import { db } from '@/lib/db'
import { adminSettings } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

const watermarkRows = Array.from({ length: 9 }, (_, index) => index)

export default async function SignIn() {
  if ((await auth.api.getSession({ headers: await headers() }))?.user) redirect('/')
  const [settings] = await db.select({ loginMessage: adminSettings.loginMessage, storeAccent: adminSettings.storeAccent }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1)
  const loginMessage = settings?.loginMessage ?? 'Her zaman daha ileri'

  return (
    <main data-animations-enabled="false" className="auth-video-screen">
      <video className="auth-video-bg" autoPlay muted loop playsInline preload="auto" poster="/images/login-video/login-showcase-poster.jpg" aria-hidden="true" tabIndex={-1}>
        <source src="/videos/login-showcase.mp4" type="video/mp4" />
      </video>
      <div className="auth-video-shade" aria-hidden="true" />
      <div className="showcase-watermark auth-video-watermark" aria-hidden="true">
        {watermarkRows.map((row) => <p key={row}>BANPAN Developer <span>/</span> BANPAN Store Go <span>/</span> BANPAN Developer <span>/</span> BANPAN Store Go</p>)}
      </div>

      <div className="auth-video-frame">
        <header className="auth-video-top">
          <Link href="/" aria-label="BANPAN Store Go ana sayfa"><BanpanWordmark inverse /></Link>
          <span className="thinking-indicator"><span className="thinking-dot" /> THINKING · DAİMA AKTİF</span>
        </header>

        <div className="auth-video-layout">
          <section className="auth-video-hero" aria-label="BANPAN Store Go tanıtımı">
            <p className="auth-video-eyebrow">Düşünüyorum. Üretiyorum. İlerliyorum.</p>
            <h1 className="auth-video-title">{loginMessage}</h1>
            <p className="auth-video-copy">BANPAN Store Go ile uygulamaları keşfet, oyunlara dal, Crex puanları kazan ve güvenle yükle. Giriş ekranındaki video artık tüm ekranı kaplıyor.</p>
            <ul className="auth-video-points">
              <li>Güvenli giriş ve korumalı hesap</li>
              <li>Crex puanları ve sponsorlu reklamlar</li>
              <li>Geliştiriciler için yayıncı stüdyosu</li>
            </ul>
          </section>

          <section className="auth-video-card" aria-labelledby="signin-title">
            <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#f1d4d7] bg-white px-3 py-1.5 text-[10px] font-extrabold tracking-[.16em] text-[#c52b3a]"><span className="size-1.5 rounded-full bg-[#ed3447]" /> BANPAN Hesaplar Merkezi</p>
            <h2 id="signin-title" className="text-3xl font-black tracking-[-.055em] text-[#111319] sm:text-4xl">Tekrar hoş geldiniz.</h2>
            <p className="mt-2 text-sm font-medium leading-6 text-[#686c74]">BANPAN Hesabınızla giriş yapın.</p>
            <div className="mt-6">
              <div className="mb-5"><h3 className="text-lg font-extrabold tracking-tight text-[#17191d]">Giriş bilgileri</h3><p className="mt-1 text-sm font-medium text-[#777b83]">E-posta adresin ve parolanla devam et.</p></div>
              <AuthForm mode="sign-in" />
              <p className="mt-4 text-center text-sm font-semibold"><Link href="/forgot-password" className="text-[#c52b3a] underline underline-offset-4">Parolamı unuttum</Link></p>
              <p className="mt-5 text-center text-sm font-medium text-[#686c74]">Hesabın yok mu? <Link href="/sign-up" className="font-extrabold text-[#d52d3e] underline underline-offset-4">Kayıt oluştur</Link></p>
            </div>
            <div className="mt-6 border-t border-[#e7e6e2] pt-5">
              <div className="flex items-center gap-3 text-[10px] font-extrabold uppercase tracking-[.18em] text-[#858890]"><span className="h-px flex-1 bg-[#deddd9]" /> YÖNETİCİ ERİŞİMİ <span className="h-px flex-1 bg-[#deddd9]" /></div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <Link href="/developer/login" className="rounded-xl border border-[#e3e1dd] bg-white px-3 py-2.5 text-center text-xs font-bold text-[#383b41] transition hover:border-[#ed3447] hover:text-[#c52b3a]">Geliştirici hesabı</Link>
                <Link href="/admin/login/redirect" className="rounded-xl border border-[#e3e1dd] bg-white px-3 py-2.5 text-center text-xs font-bold text-[#383b41] transition hover:border-[#ed3447] hover:text-[#c52b3a]">Yönetici hesabı</Link>
                <Link href="/developer" className="rounded-xl bg-[#ed3447] px-3 py-2.5 text-center text-xs font-extrabold text-white transition hover:bg-[#d52d3e] sm:col-span-2">Geliştirici programına başvur <span aria-hidden="true">→</span></Link>
              </div>
            </div>
            <p className="mt-5 text-center text-xs font-medium leading-5 text-[#858890]">Devam ederek BANPAN Store Go kullanım koşullarını kabul etmiş olursun.</p>
          </section>
        </div>

        <footer className="auth-video-foot">
          <span>BANPAN Developer · Evreni Anlamak</span>
          <span>BANPAN Store Go · Güvenli giriş</span>
        </footer>
      </div>
    </main>
  )
}
