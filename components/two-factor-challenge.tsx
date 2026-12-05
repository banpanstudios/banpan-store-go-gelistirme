'use client'

import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function TwoFactorChallenge({ returnTo = '/' }: { returnTo?: string }) {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [useBackupCode, setUseBackupCode] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function verify(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
        : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, '') })
      if (result.error) setError('Kod geçersiz veya süresi dolmuş. Yeniden deneyin.')
      else {
        router.replace(returnTo)
        router.refresh()
      }
    } catch {
      setError('Doğrulama yapılamadı. Lütfen yeniden deneyin.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0b0c10] px-5 py-10 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#17181e] p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go · Hesap güvenliği</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Giriş kodunu doğrula</h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">Parolan doğrulandı. Devam etmek için authenticator uygulamandaki güncel kodu gir.</p>
        <form onSubmit={verify} className="mt-7 flex flex-col gap-4">
          <label htmlFor="two-factor-code" className="grid gap-2 text-sm font-semibold text-zinc-200">{useBackupCode ? 'Tek kullanımlık kurtarma kodu' : '6 haneli doğrulama kodu'}
            <input id="two-factor-code" autoFocus inputMode={useBackupCode ? 'text' : 'numeric'} autoComplete="one-time-code" pattern={useBackupCode ? undefined : '[0-9]{6}'} maxLength={useBackupCode ? 32 : 6} value={code} onChange={(event) => setCode(useBackupCode ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))} required className="h-12 rounded-xl border border-white/15 bg-[#101116] px-4 text-center font-mono text-lg tracking-[.25em] text-white outline-none focus:border-[#58c8f4] focus:ring-2 focus:ring-[#58c8f4]/20" />
          </label>
          {error && <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">{error}</p>}
          <button disabled={pending} className="h-12 rounded-xl bg-[#087da8] text-sm font-bold text-white transition hover:bg-[#09688b] disabled:opacity-50">{pending ? 'Kontrol ediliyor…' : 'Giriş yap'}</button>
        </form>
        <button type="button" onClick={() => { setUseBackupCode((current) => !current); setCode(''); setError('') }} className="mt-4 text-sm font-semibold text-[#8ce1ff] underline decoration-white/20 underline-offset-4 hover:decoration-[#8ce1ff]">{useBackupCode ? 'Authenticator kodu kullan' : 'Kurtarma kodu kullan'}</button>
        <p className="mt-6 border-t border-white/10 pt-5 text-xs leading-5 text-zinc-500">Bu kodlar Google Authenticator ve Microsoft Authenticator ile uyumludur. Kodunu kimseyle paylaşma.</p>
      </section>
    </main>
  )
}
