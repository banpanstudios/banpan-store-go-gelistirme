'use client'

import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const inputClassName = 'h-12 w-full rounded-xl border border-[#deddd9] bg-white px-4 text-sm font-semibold text-[#17191d] outline-none transition placeholder:font-medium placeholder:text-[#9a9ca2] focus-visible:border-[#ed3447] focus-visible:ring-4 focus-visible:ring-[#ed3447]/10'

export function AuthForm({ mode, redirectTo = '/' }: { mode: 'sign-in' | 'sign-up'; redirectTo?: string }) {
  const router = useRouter()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!window.confirm(mode === 'sign-in' ? 'BANPAN mağazasına giriş yapmak istediğinize emin misiniz?' : 'BANPAN mağazasında hesabınızı oluşturmak istediğinize emin misiniz?')) return
    setError('')
    setPending(true)

    const data = new FormData(event.currentTarget)
    const email = String(data.get('email'))
    const password = String(data.get('password'))
    const name = String(data.get('name') || '')
    const result = mode === 'sign-in'
      ? await authClient.signIn.email({ email, password })
      : await authClient.signUp.email({ email, password, name })

    setPending(false)
    if (result.error) {
      setError(mode === 'sign-in'
        ? 'E-posta adresi veya parola geçersiz. Lütfen bilgilerinizi kontrol ederek yeniden deneyin.'
        : 'Kayıt işlemi tamamlanamadı. Lütfen bilgilerinizi kontrol edip tekrar deneyin.')
    } else if (mode === 'sign-in' && result.data && 'twoFactorRedirect' in result.data && result.data.twoFactorRedirect) {
      router.push('/two-factor')
    } else {
      router.push(redirectTo)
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
      setError('Geçiş anahtarıyla giriş yapılamadı. Lütfen kayıtlı anahtarınızı kontrol ederek yeniden deneyin.')
    } else {
      router.push(redirectTo)
      router.refresh()
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      {mode === 'sign-up' && (
        <label htmlFor="auth-name" className="grid gap-2 text-sm font-extrabold text-[#101827]">
          Adınız ve soyadınız
          <input id="auth-name" name="name" autoComplete="name" required className={inputClassName} placeholder="Adınızı ve soyadınızı yazın" />
        </label>
      )}
      <label htmlFor="auth-email" className="grid gap-2 text-sm font-extrabold text-[#101827]">
        E-posta adresiniz
        <input id="auth-email" name="email" type="email" autoComplete={mode === 'sign-in' ? 'username' : 'email'} required className={inputClassName} placeholder="adiniz@ornek.com" />
      </label>
      <label htmlFor="auth-password" className="grid gap-2 text-sm font-extrabold text-[#101827]">
        Parolanız
        <input id="auth-password" name="password" type="password" autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'} minLength={8} required className={inputClassName} placeholder={mode === 'sign-in' ? 'Parolanızı girin' : 'En az 8 karakter'} />
      </label>
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold leading-6 text-red-800">{error}</p>}
      <button disabled={pending} className="h-12 rounded-xl bg-[#ed3447] text-sm font-extrabold text-white shadow-sm transition hover:bg-[#d52d3e] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#ed3447]/25 disabled:cursor-wait disabled:opacity-60">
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
