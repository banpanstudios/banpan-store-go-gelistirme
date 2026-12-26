'use client'

import Link from 'next/link'
import { useState } from 'react'

const inputClassName = 'h-12 w-full rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold text-[#17191d] outline-none transition placeholder:font-medium placeholder:text-[#9a9ca2] focus-visible:border-[#ed3447] focus-visible:ring-4 focus-visible:ring-[#ed3447]/10'

export function AuthenticatorPasswordReset() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [pending, setPending] = useState(false)

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/authenticator-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), code }),
      })
      const result = await response.json() as { token?: string; error?: string }
      if (!response.ok || !result.token) {
        setError(result.error ?? 'Bu doğrulama başarısız oldu. Tekrar deneyin.')
        return
      }
      setToken(result.token)
    } catch {
      setError('İstek tamamlanamadı. Lütfen bağlantını kontrol edip yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  async function resetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password !== confirmPassword) {
      setError('Parola alanları eşleşmiyor.')
      return
    }

    setPending(true)
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      })
      if (!response.ok) {
        setError('BANPAN Güvenlik kodunuzun süresi dolmuştur. Yeni kod ile şifrenizi sıfırlayın.')
        return
      }
      setToken('')
      setCode('')
      setPassword('')
      setConfirmPassword('')
      setComplete(true)
    } catch {
      setError('İstek tamamlanamadı. Lütfen bağlantını kontrol edip yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#f7f7f5] px-5 py-10 text-[#17191d]">
      <section className="w-full max-w-md rounded-[1.75rem] border border-[#e5e4e1] bg-white p-6 shadow-[0_24px_70px_-45px_rgba(23,25,29,.32)] sm:p-8">
        <p className="inline-flex items-center gap-2 rounded-full border border-[#f1d4d7] bg-white px-3 py-1.5 text-[10px] font-extrabold tracking-[.16em] text-[#c52b3a]">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#ed3447]" /> HESAP KURTARMA
        </p>
        <h1 className="mt-5 text-3xl font-black tracking-[-.05em]">Unutulan şifreyi sıfırlayın.</h1>
        {complete ? (
          <div className="mt-5" role="status">
            <p className="text-sm leading-6 text-[#555b65]">Başarılı şekilde tamamlanmıştır. Lütfen yeni şifreniz ile giriş yaparak kontrol ediniz.</p>
            <Link href="/sign-in" className="mt-6 flex h-12 items-center justify-center rounded-xl bg-[#ed3447] text-sm font-extrabold text-white transition hover:bg-[#d52d3e]">Giriş sayfasına dön</Link>
          </div>
        ) : token ? (
          <>
            <p className="mt-3 text-sm leading-6 text-[#686c74]">Authenticator kodun doğrulandı. Sıfırlama izni 10 dakika geçerlidir.</p>
            <form onSubmit={resetPassword} className="mt-7 flex flex-col gap-5">
              <label htmlFor="new-password" className="grid gap-2 text-sm font-extrabold">Yeni parolan
                <input id="new-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} className={inputClassName} placeholder="En az 8 karakter" />
              </label>
              <label htmlFor="confirm-password" className="grid gap-2 text-sm font-extrabold">Yeni parolanı doğrula
                <input id="confirm-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClassName} placeholder="Parolanı yeniden yaz" />
              </label>
              {error && <p role="alert" className="rounded-xl border border-[#f1d4d7] bg-[#fff5f6] px-4 py-3 text-sm leading-6 text-[#9b2633]">{error}</p>}
              <button disabled={pending} className="h-12 rounded-xl bg-[#ed3447] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#d52d3e] disabled:cursor-wait disabled:opacity-60">{pending ? 'Parola güncelleniyor…' : 'Parolayı güncelle'}</button>
            </form>
          </>
        ) : (
          <>
            <p className="mt-3 text-sm leading-6 text-[#686c74]">Hesabına bağlı e-posta adresini ve Authenticator uygulamandaki güncel 6 haneli kodu gir.</p>
            <form onSubmit={verifyCode} className="mt-7 flex flex-col gap-5">
              <label htmlFor="reset-email" className="grid gap-2 text-sm font-extrabold">E-posta adresin
                <input id="reset-email" type="email" autoComplete="email" maxLength={254} required value={email} onChange={(event) => setEmail(event.target.value)} className={inputClassName} placeholder="adiniz@ornek.com" />
              </label>
              <label htmlFor="authenticator-code" className="grid gap-2 text-sm font-extrabold">Authenticator kodu
                <input id="authenticator-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} className={`${inputClassName} text-center font-mono text-lg tracking-[.25em]`} placeholder="000000" />
              </label>
              {error && <p role="alert" className="rounded-xl border border-[#f1d4d7] bg-[#fff5f6] px-4 py-3 text-sm leading-6 text-[#9b2633]">{error}</p>}
              <button disabled={pending} className="h-12 rounded-xl bg-[#ed3447] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#d52d3e] disabled:cursor-wait disabled:opacity-60">{pending ? 'Kod doğrulanıyor…' : 'Kodu doğrula'}</button>
            </form>
          </>
        )}
        {!complete && <p className="mt-6 text-center text-sm font-medium text-[#686c74]">Parolanı hatırladın mı? <Link href="/sign-in" className="font-extrabold text-[#d52d3e] underline underline-offset-4">Giriş yap</Link></p>}
        <p className="mt-6 border-t border-[#e7e6e2] pt-5 text-xs leading-5 text-[#858890]">Bu yöntem yalnızca Authenticator ile iki faktörlü doğrulamayı önceden etkinleştirmiş hesaplarda çalışır. Kodunu kimseyle paylaşma.</p>
      </section>
    </main>
  )
}
