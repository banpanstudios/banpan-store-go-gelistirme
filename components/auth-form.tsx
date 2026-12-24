'use client'

import { authClient } from '@/lib/auth-client'
import { saveUserContactDetails } from '@/app/actions/settings'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { RingLoader } from '@/components/ring-loader'

const inputClassName = 'h-12 w-full rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold text-[#17191d] outline-none transition placeholder:font-medium placeholder:text-[#9a9ca2] focus-visible:border-[#ed3447] focus-visible:ring-4 focus-visible:ring-[#ed3447]/10'

export function AuthForm({ mode, redirectTo = '/' }: { mode: 'sign-in' | 'sign-up'; redirectTo?: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!window.confirm(mode === 'sign-in' ? 'Bu mağazaya giriş yapmak istediğinizden emin misiniz? -BANPAN Defender' : 'BANPAN mağazasında hesabınızı oluşturmak istediğinize emin misiniz?')) return
    setError('')
    setPending(true)

    const data = new FormData(event.currentTarget)
    const email = String(data.get('email'))
    const password = String(data.get('password'))
    const name = String(data.get('name') || '')
    const result = mode === 'sign-in'
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name })

    if (!result.error && mode === 'sign-up') {
      try {
        const contactData = new FormData()
        for (const field of ['phone', 'country', 'city', 'addressLine']) {
          const value = data.get(field)
          if (value) contactData.set(field, value)
        }
        await saveUserContactDetails(contactData)
      } catch {
        setPending(false)
        setError('Hesabın oluşturuldu ancak ek iletişim bilgileri kaydedilemedi. Giriş yaptıktan sonra Profil ve ayarlar bölümünden ekleyebilirsin.')
        return
      }
    }

    setPending(false)
    if (result.error) {
      setError(mode === 'sign-in'
        ? 'Opss birşeyler hatalı lütfen hatalı işmeleri düzeltiniz.'
        : 'Şuanda geçici sorun yaşıyoruz. Dilerseniz yeniden deneyebilir, bekleyerek deneyebilir veya info@banpansoftware.com adresine yazabilirsiniz.')
    } else if (mode === 'sign-in' && result.data && 'twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
      router.push(`/two-factor?next=${encodeURIComponent(redirectTo)}`)
    } else {
      router.push(`/two-factor/setup?next=${encodeURIComponent(mode === 'sign-up' ? '/' : redirectTo)}`)
      router.refresh()
    }
  }

  async function signInWithPasskey() {
    if (!window.confirm('BANPAN mağazasına geçiş anahtarıyla giriş yapmak istediğinize emin misiniz?')) return
    setError('')
    setPending(true)
    const result = await authClient.signIn.passkey()
    setPending(false)

    if (result.error) {
      setError('Hesabınıza ait geçiş anahtarı bulamadık. Bir tane oluşturun.')
    } else if (result.data && 'twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
      router.push(`/two-factor?next=${encodeURIComponent(redirectTo)}`)
    } else {
      router.push(`/two-factor/setup?next=${encodeURIComponent(redirectTo)}`)
      router.refresh()
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <div role="note" className="auth-email-warning rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950"><strong className="block">Hesap bilgilerinizi giriniz.</strong> Gmail adresleri kabul edilmemektedir. Hesabınız yoksa @sts.com veya @banpansoftware.com uzantılı yeni bir hesap oluşturun (ücretsiz).</div>
      {mode === 'sign-up' && (
        <>
          <label htmlFor="auth-name" className="grid gap-2 text-sm font-extrabold text-[#101827]">
            Adınız ve soyadınız
            <input id="auth-name" name="name" autoComplete="name" required className={inputClassName} placeholder="Adınızı ve soyadınızı yazın" />
          </label>
          <div className="grid gap-4 rounded-2xl border border-[#dce3ed] bg-[#f7f9fc] p-4 sm:grid-cols-2">
            <p className="text-xs leading-5 text-[#536178] sm:col-span-2">İletişim ve bölge bilgileri isteğe bağlıdır. Açık adres verme; yalnızca mahalle/ilçe düzeyinde bilgi paylaş. Bu bilgiler hesabına özel kalır ve yönetici panelinde gösterilmez.</p>
            <label htmlFor="auth-phone" className="grid gap-2 text-sm font-extrabold text-[#101827]">Telefon (isteğe bağlı)<input id="auth-phone" name="phone" type="tel" autoComplete="tel" maxLength={40} className={inputClassName} placeholder="+90 5xx xxx xx xx" /></label>
            <label htmlFor="auth-country" className="grid gap-2 text-sm font-extrabold text-[#101827]">Ülke (isteğe bağlı)<input id="auth-country" name="country" autoComplete="country-name" maxLength={100} className={inputClassName} placeholder="Türkiye" /></label>
            <label htmlFor="auth-city" className="grid gap-2 text-sm font-extrabold text-[#101827]">Şehir / ilçe (isteğe bağlı)<input id="auth-city" name="city" autoComplete="address-level2" maxLength={100} className={inputClassName} placeholder="İl ve ilçe" /></label>
            <label htmlFor="auth-address" className="grid gap-2 text-sm font-extrabold text-[#101827]">Adres bilgisi (isteğe bağlı)<input id="auth-address" name="addressLine" autoComplete="address-line1" maxLength={180} className={inputClassName} placeholder="Mahalle veya bölge; kapı numarası yazma" /></label>
          </div>
        </>
      )}
      <label htmlFor="auth-email" className="grid gap-2 text-sm font-extrabold text-[#101827]">
        E-posta adresiniz
        <input id="auth-email" name="email" type="email" autoComplete={mode === 'sign-in' ? 'username' : 'email'} required className={inputClassName} placeholder="adiniz@ornek.com" />
      </label>
      <label htmlFor="auth-password" className="grid gap-2 text-sm font-extrabold text-[#101827]">
        Parolanız
        <input id="auth-password" name="password" type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minLength={8} required className={inputClassName} placeholder={mode === 'sign-in' ? 'Parolanızı girin' : 'En az 8 karakter'} />
      </label>
      {error && <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-5" onClick={() => setError('')}><section role="alertdialog" aria-modal="true" aria-labelledby="auth-error-title" className="w-full max-w-md rounded-3xl border border-[#f1d4d7] bg-white p-7 text-center shadow-2xl" onClick={(event) => event.stopPropagation()}><div aria-hidden="true" className="mx-auto grid size-12 place-items-center rounded-2xl bg-[#fff0f1] text-lg font-black text-[#c52b3a]">!</div><h2 id="auth-error-title" className="mt-4 text-xl font-black text-[#17191d]">İşlem tamamlanamadı</h2><p role="alert" className="mt-2 text-sm leading-6 text-[#555b65]">{error}</p><button type="button" autoFocus onClick={() => setError('')} className="mt-6 min-h-11 rounded-xl bg-[#ed3447] px-6 py-3 text-sm font-extrabold text-white hover:bg-[#d52d3e]">Anladım</button></section></div>}
      <button disabled={pending} aria-busy={pending} className="flex h-12 items-center justify-center gap-3 rounded-xl bg-[#ed3447] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#d52d3e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ed3447]/25 disabled:cursor-wait disabled:opacity-60">
        {pending && <RingLoader size={28} />}
        {pending ? 'İşleminiz sürüyor…' : mode === 'sign-in' ? 'Giriş yapınız' : 'Hesabınızı oluşturunuz'}
      </button>
      {mode === 'sign-in' && (
        <>
          <div className="flex items-center gap-3 text-xs font-semibold text-[#7c8798]" aria-hidden="true"><span className="h-px flex-1 bg-[#dce3ed]" /> veya <span className="h-px flex-1 bg-[#dce3ed]" /></div>
          <button type="button" disabled={pending} onClick={signInWithPasskey} className="h-12 rounded-xl border border-[#ed3447] bg-white text-sm font-extrabold text-[#c52b3a] transition hover:bg-[#fff5f6] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ed3447]/15 disabled:cursor-wait disabled:opacity-60">
            Geçiş anahtarıyla giriş yapınız
          </button>
        </>
      )}
    </form>
  )
}
