'use client'

import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function AuthForm({ mode, redirectTo = '/' }: { mode: 'sign-in' | 'sign-up'; redirectTo?: string }) {
  const router = useRouter(); const [error, setError] = useState(''); const [pending, setPending] = useState(false)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setPending(true)
    const data = new FormData(event.currentTarget); const email = String(data.get('email')); const password = String(data.get('password')); const name = String(data.get('name') || '')
    const result = mode === 'sign-in' ? await authClient.signIn.email({ email, password }) : await authClient.signUp.email({ email, password, name })
    setPending(false); if (result.error) setError(mode === 'sign-in' ? 'E-posta veya şifre hatalı. Bilgilerini kontrol edip tekrar dene.' : 'Hesap oluşturulamadı. E-posta adresini ve şifreni kontrol et.'); else { router.push(redirectTo); router.refresh() }
  }
  async function signInWithPasskey() {
    setError(''); setPending(true)
    const result = await authClient.signIn.passkey()
    setPending(false)
    if (result.error) setError('Geçiş anahtarıyla giriş yapılamadı. Cihazınızda kayıtlı bir anahtar olduğundan emin olun.')
    else { router.push(redirectTo); router.refresh() }
  }
  return <form onSubmit={submit} className="flex flex-col gap-5">
    {mode === 'sign-up' && <label className="grid gap-2 text-sm font-medium">Adınız<input name="name" required className="h-11 rounded-xl border bg-background px-3" placeholder="Ada Lovelace" /></label>}
    <label className="grid gap-2 text-sm font-medium">E-posta<input name="email" type="email" required className="h-11 rounded-xl border bg-background px-3" placeholder="siz@ornek.com" /></label>
    <label className="grid gap-2 text-sm font-medium">Şifre<input name="password" type="password" minLength={8} required className="h-11 rounded-xl border bg-background px-3" placeholder="En az 8 karakter" /></label>
    {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    <button disabled={pending} className="h-11 rounded-xl bg-foreground font-semibold text-background disabled:opacity-50">{pending ? 'Bekleyin...' : mode === 'sign-in' ? 'Giriş yap' : 'Hesap oluştur'}</button>
    {mode === 'sign-in' && <><div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> veya <span className="h-px flex-1 bg-border" /></div><button type="button" disabled={pending} onClick={signInWithPasskey} className="h-11 rounded-xl border border-[#1769e0] font-semibold text-[#1769e0] disabled:opacity-50">Geçiş anahtarı ile giriş yap</button></>}
  </form>
}
