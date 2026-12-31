'use client'

import { authClient } from '@/lib/auth-client'
import { saveUserContactDetails } from '@/app/actions/settings'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { RingLoader } from '@/components/ring-loader'
import { useConfirm } from '@/components/confirm-dialog'

type Tone = 'glass' | 'light'

const tones = {
  light: {
    input: 'h-12 w-full rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold text-[#17191d] outline-none transition placeholder:font-medium placeholder:text-[#9a9ca2] focus-visible:border-[#ed3447] focus-visible:ring-4 focus-visible:ring-[#ed3447]/10',
    label: 'text-[#101827]',
    note: 'border-amber-300 bg-amber-50 text-amber-950',
    group: 'border-[#dce3ed] bg-[#f7f9fc]',
    groupText: 'text-[#536178]',
    divider: 'text-[#7c8798]',
    line: 'bg-[#dce3ed]',
    secondary: 'border-[#ed3447] bg-white text-[#c52b3a] hover:bg-[#fff5f6]',
  },
  glass: {
    input: 'h-12 w-full rounded-lg border border-white/30 bg-white/[0.06] px-4 text-sm font-semibold text-white outline-none backdrop-blur-sm transition placeholder:font-medium placeholder:text-white/50 hover:border-white/50 focus-visible:border-[#6cb8ff] focus-visible:bg-white/10 focus-visible:ring-4 focus-visible:ring-[#6cb8ff]/20',
    label: 'text-white',
    note: 'border-amber-200/40 bg-amber-300/10 text-amber-50',
    group: 'border-white/20 bg-white/[0.04]',
    groupText: 'text-white/70',
    divider: 'text-white/60',
    line: 'bg-white/20',
    secondary: 'border-white/40 bg-transparent text-white hover:bg-white/10',
  },
} as const

export function AuthForm({ mode, redirectTo = '/', tone = 'light', socialProviders = [] }: { mode: 'sign-in' | 'sign-up'; redirectTo?: string; tone?: Tone; socialProviders?: Array<'google'> }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [confirm, confirmDialog] = useConfirm()
  const t = tones[tone]

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const accepted = await confirm({
      title: mode === 'sign-in' ? 'Giriş yapılsın mı?' : 'Hesap oluşturulsun mu?',
      message: mode === 'sign-in' ? 'Bu mağazaya giriş yapmak istediğinizden emin misiniz? -BANPAN Defender' : 'BANPAN mağazasında hesabınızı oluşturmak istediğinize emin misiniz?',
      confirmLabel: mode === 'sign-in' ? 'Giriş yap' : 'Hesap oluştur',
    })
    if (!accepted) return
    setError('')
    setPending(true)

    const email = String(data.get('email'))
    const password = String(data.get('password'))
    const name = String(data.get('name') || '')
    const rememberMe = data.get('rememberMe') === 'on'

    try {
      const result = mode === 'sign-in'
        ? await authClient.signIn.email({ email, password, rememberMe, callbackURL: redirectTo })
        : await authClient.signUp.email({ email, password, name, callbackURL: redirectTo })

      if (result.error) {
        setError(mode === 'sign-in'
          ? 'Opss birşeyler hatalı lütfen hatalı işmeleri düzeltiniz.'
          : 'Şuanda geçici sorun yaşıyoruz. Dilerseniz yeniden deneyebilir, bekleyerek deneyebilir veya info@banpansoftware.com adresine yazabilirsiniz.')
        return
      }

      if (mode === 'sign-up') {
        try {
          const contactData = new FormData()
          for (const field of ['phone', 'country', 'city', 'addressLine']) {
            const value = data.get(field)
            if (value) contactData.set(field, value)
          }
          await saveUserContactDetails(contactData)
        } catch {
          setError('Hesabın oluşturuldu ancak ek iletişim bilgileri kaydedilemedi. Giriş yaptıktan sonra Profil ve ayarlar bölümünden ekleyebilirsin.')
          return
        }
      }

      if (mode === 'sign-in' && result.data && 'twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
        router.push(`/two-factor?next=${encodeURIComponent(redirectTo)}`)
      } else {
        router.push(`/two-factor/setup?next=${encodeURIComponent(redirectTo)}`)
        router.refresh()
      }
    } catch {
      setError('Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  async function signInWithSocial(provider: 'google') {
    setError('')
    setPending(true)
    try {
      const result = await authClient.signIn.social({
        provider,
        callbackURL: `/two-factor/setup?next=${encodeURIComponent(redirectTo)}`,
      })
      if (result.error) setError('Bu sağlayıcıyla giriş tamamlanamadı. Lütfen yeniden deneyin.')
    } catch {
      setError('Bu sağlayıcıyla giriş tamamlanamadı. Lütfen yeniden deneyin.')
    } finally {
      setPending(false)
    }
  }

  async function signInWithPasskey() {
    const accepted = await confirm({ title: 'Geçiş anahtarıyla giriş', message: 'BANPAN mağazasına geçiş anahtarıyla giriş yapmak istediğinize emin misiniz?', confirmLabel: 'Devam et' })
    if (!accepted) return
    setError('')
    setPending(true)
    try {
      const result = await authClient.signIn.passkey()
      if (result.error) {
        setError('Hesabınıza ait geçiş anahtarı bulamadık. Parolanızla giriş yapıp ayarlardan bir tane oluşturun.')
      } else if (result.data && 'twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
        router.push(`/two-factor?next=${encodeURIComponent(redirectTo)}`)
      } else {
        router.push(`/two-factor/setup?next=${encodeURIComponent(redirectTo)}`)
        router.refresh()
      }
    } catch {
      setError('Geçiş anahtarı bu tarayıcıda kullanılamıyor. Parolanızla giriş yapabilirsiniz.')
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {mode === 'sign-up' && <div role="note" className={`auth-email-warning rounded-xl border px-4 py-3 text-sm leading-6 ${t.note}`}><strong className="block">Hesap bilgilerinizi giriniz.</strong> Parolalı BANPAN hesabı için @sts.com veya @banpansoftware.com adresi kullanın. Google ile doğrulanan Gmail adresleri kabul edilir.</div>}
      {mode === 'sign-in' && <p role="note" className={`rounded-xl border px-4 py-3 text-sm leading-6 ${t.group}`}>BANPAN RATA koruması etkin: hatalı giriş ve doğrulama istekleri sınırlandırılır.</p>}
      {mode === 'sign-up' && (
        <>
          <label htmlFor="auth-name" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>
            Adınız ve soyadınız
            <input id="auth-name" name="name" autoComplete="name" required className={t.input} placeholder="Adınızı ve soyadınızı yazın" />
          </label>
          <div className={`grid gap-4 rounded-xl border p-4 sm:grid-cols-2 ${t.group}`}>
            <p className={`text-xs leading-5 sm:col-span-2 ${t.groupText}`}>Hesabınıza bazı bilgiler ekleyin. Bu bilgiler puanlar ve iletişim için kullanılacaktır. Telefon numaranız hariç.</p>
            <label htmlFor="auth-phone" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>Telefon<input id="auth-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className={t.input} placeholder="+90 5xx xxx xx xx" /></label>
            <label htmlFor="auth-country" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>Ülke <input id="auth-country" name="country" autoComplete="country-name" maxLength={100} className={t.input} placeholder="Türkiye" /></label>
            <label htmlFor="auth-city" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>Şehir / ilçe <input id="auth-city" name="city" autoComplete="address-level2" maxLength={100} className={t.input} placeholder="İl ve ilçe" /></label>
            <label htmlFor="auth-address" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>Adres bilgisi <input id="auth-address" name="addressLine" autoComplete="address-line1" maxLength={180} className={t.input} placeholder="Mahalle veya bölge; kapı numarası yazma" /></label>
          </div>
        </>
      )}
      <label htmlFor="auth-email" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>
        E-posta adresiniz
        <input id="auth-email" name="email" type="email" autoComplete={mode === 'sign-in' ? 'username' : 'email'} required className={t.input} placeholder="adiniz@ornek.com" />
      </label>
      <label htmlFor="auth-password" className={`grid gap-2 text-sm font-extrabold ${t.label}`}>
        Parolanız
        <input id="auth-password" name="password" type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minLength={8} required className={t.input} placeholder={mode === 'sign-in' ? 'Parolanızı girin' : 'En az 8 karakter'} />
      </label>
      {mode === 'sign-in' && <label className={`flex min-h-11 items-center gap-3 text-sm font-semibold ${t.label}`}><input name="rememberMe" type="checkbox" defaultChecked className="size-4 accent-[#6cb8ff]" />E-posta/parola girişinde bu tarayıcıda beni hatırla</label>}
      {error && <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5" onClick={() => setError('')}><section role="alertdialog" aria-modal="true" aria-labelledby="auth-error-title" className="w-full max-w-md rounded-2xl border border-[#f1d4d7] bg-white p-7 text-center shadow-2xl" onClick={(event) => event.stopPropagation()}><div aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#fff0f1] text-lg font-black text-[#c52b3a]">!</div><h2 id="auth-error-title" className="mt-4 text-xl font-black text-[#17191d]">İşlem tamamlanamadı</h2><p role="alert" className="mt-2 text-sm leading-6 text-[#555b65]">{error}</p><button type="button" autoFocus onClick={() => setError('')} className="mt-6 min-h-11 rounded-lg bg-[#0067c0] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#005aa7]">Anladım</button></section></div>}
      <button disabled={pending} aria-busy={pending} className="flex h-12 items-center justify-center gap-3 rounded-lg bg-[#0067c0] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#005aa7] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6cb8ff]/40 disabled:cursor-wait disabled:opacity-60">
        {pending && <RingLoader size={28} />}
        {pending ? 'İşleminiz sürüyor…' : mode === 'sign-in' ? 'Giriş yapınız' : 'Hesabınızı oluşturunuz'}
      </button>
      {socialProviders.length > 0 && (
        <>
          <div className={`flex items-center gap-3 text-xs font-semibold ${t.divider}`} aria-hidden="true"><span className={`h-px flex-1 ${t.line}`} /> veya <span className={`h-px flex-1 ${t.line}`} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {socialProviders.includes('google') && <button type="button" disabled={pending} onClick={() => void signInWithSocial('google')} className={`flex h-12 items-center justify-center gap-2 rounded-lg border text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6cb8ff]/30 disabled:cursor-wait disabled:opacity-60 ${t.secondary}`}><span aria-hidden="true" className="font-black text-[#6cb8ff]">G</span>Google ile devam et</button>}
          </div>
        </>
      )}
      {mode === 'sign-in' && (
        <>
          {socialProviders.length > 0 && <div className={`flex items-center gap-3 text-xs font-semibold ${t.divider}`} aria-hidden="true"><span className={`h-px flex-1 ${t.line}`} /> veya <span className={`h-px flex-1 ${t.line}`} /></div>}
          <button type="button" disabled={pending} onClick={signInWithPasskey} className={`h-12 rounded-lg border text-sm font-extrabold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#6cb8ff]/30 disabled:cursor-wait disabled:opacity-60 ${t.secondary}`}>
            Geçiş anahtarıyla giriş yapınız
          </button>
        </>
      )}
      {confirmDialog}
    </form>
  )
}
