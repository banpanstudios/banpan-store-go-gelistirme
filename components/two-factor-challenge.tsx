'use client'

import { authClient } from '@/lib/auth-client'
import { PatternPad } from '@/components/pattern-pad'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function TwoFactorChallenge({
  returnTo = '/',
  patternEnabled = false,
  totpEnabled = true,
}: {
  returnTo?: string
  patternEnabled?: boolean
  totpEnabled?: boolean
}) {
  const router = useRouter()
  const [method, setMethod] = useState<'pattern' | 'totp'>(patternEnabled ? 'pattern' : 'totp')
  const [pattern, setPattern] = useState<number[]>([])
  const [code, setCode] = useState('')
  const [useBackupCode, setUseBackupCode] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  function finish() {
    router.replace(returnTo)
    router.refresh()
  }

  async function verifyCode(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = useBackupCode
        ? await authClient.twoFactor.verifyBackupCode({ code: code.trim() })
        : await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, '') })
      if (result.error) setError('Kod geçersiz veya süresi dolmuş. Yeniden deneyin.')
      else finish()
    } catch {
      setError('Doğrulama yapılamadı. Lütfen yeniden deneyin.')
    } finally {
      setPending(false)
    }
  }

  async function verifyPattern(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const response = await fetch('/api/auth/pattern/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pattern }),
      })
      const data = (await response.json().catch(() => null)) as { message?: string } | null
      if (!response.ok) {
        setError(data?.message || 'Desen doğrulanamadı. Lütfen yeniden dene.')
        setPattern([])
        return
      }
      finish()
    } catch {
      setError('Doğrulama yapılamadı. Lütfen yeniden deneyin.')
      setPattern([])
    } finally {
      setPending(false)
    }
  }

  const showPattern = patternEnabled && (method === 'pattern' || !totpEnabled)
  const showMethodSwitch = patternEnabled && totpEnabled

  return (
    <main className="grid min-h-screen place-items-center bg-[#0b0c10] px-5 py-10 text-white">
      <section className="w-full max-w-md rounded-3xl border border-white/10 bg-[#17181e] p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go · Hesap güvenliği</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">
          {showPattern ? 'Desenini çiz' : 'Giriş kodunu doğrula'}
        </h1>
        <p className="mt-3 text-sm leading-6 text-zinc-400">
          {showPattern
            ? 'Parolan doğrulandı. Devam etmek için hesabının 9 noktalı desenini çiz.'
            : 'Parolan doğrulandı. Devam etmek için authenticator uygulamandaki güncel kodu gir.'}
        </p>

        {showMethodSwitch && (
          <div role="tablist" aria-label="Doğrulama yöntemi" className="mt-6 grid grid-cols-2 gap-2 rounded-xl bg-[#101116] p-1">
            <button
              type="button"
              role="tab"
              aria-selected={method === 'pattern'}
              onClick={() => {
                setMethod('pattern')
                setError('')
              }}
              className={`min-h-11 rounded-lg px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58c8f4]/50 ${
                method === 'pattern' ? 'bg-[#087da8] text-white' : 'text-[#aab6c2] hover:bg-white/5'
              }`}
            >
              Desen
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={method !== 'pattern'}
              onClick={() => {
                setMethod('totp')
                setError('')
              }}
              className={`min-h-11 rounded-lg px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58c8f4]/50 ${
                method !== 'pattern' ? 'bg-[#087da8] text-white' : 'text-[#aab6c2] hover:bg-white/5'
              }`}
            >
              Authenticator kodu
            </button>
          </div>
        )}

        {showPattern ? (
          <form onSubmit={verifyPattern} className="mt-7 flex flex-col gap-4">
            <div className="flex justify-center">
              <PatternPad
                value={pattern}
                onChange={setPattern}
                disabled={pending}
                labelledBy={undefined}
              />
            </div>
            {error && (
              <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">
                {error}
              </p>
            )}
            <button
              disabled={pending || pattern.length < 4}
              className="h-12 rounded-xl bg-[#087da8] text-sm font-bold text-white transition hover:bg-[#09688b] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {pending ? 'Kontrol ediliyor…' : 'Desenle giriş yap'}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={verifyCode} className="mt-7 flex flex-col gap-4">
              <label htmlFor="two-factor-code" className="grid gap-2 text-sm font-semibold text-zinc-200">
                {useBackupCode ? 'Tek kullanımlık kurtarma kodu' : '6 haneli doğrulama kodu'}
                <input
                  id="two-factor-code"
                  autoFocus
                  inputMode={useBackupCode ? 'text' : 'numeric'}
                  autoComplete="one-time-code"
                  pattern={useBackupCode ? undefined : '[0-9]{6}'}
                  maxLength={useBackupCode ? 32 : 6}
                  value={code}
                  onChange={(event) => setCode(useBackupCode ? event.target.value : event.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  className="h-12 rounded-xl border border-white/15 bg-[#101116] px-4 text-center font-mono text-lg tracking-[.25em] text-white outline-none focus:border-[#58c8f4] focus:ring-2 focus:ring-[#58c8f4]/20"
                />
              </label>
              {error && (
                <p role="alert" className="rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">
                  {error}
                </p>
              )}
              <button disabled={pending} className="h-12 rounded-xl bg-[#087da8] text-sm font-bold text-white transition hover:bg-[#09688b] disabled:opacity-50">
                {pending ? 'Kontrol ediliyor…' : 'Giriş yap'}
              </button>
            </form>
            <button
              type="button"
              onClick={() => {
                setUseBackupCode((current) => !current)
                setCode('')
                setError('')
              }}
              className="mt-4 text-sm font-semibold text-[#8ce1ff] underline decoration-white/20 underline-offset-4 hover:decoration-[#8ce1ff]"
            >
              {useBackupCode ? 'Authenticator kodu kullan' : 'Kurtarma kodu kullan'}
            </button>
          </>
        )}

        <p className="mt-6 border-t border-white/10 pt-5 text-xs leading-5 text-zinc-500">
          Authenticator kodları Google Authenticator ve Microsoft Authenticator ile uyumludur. Desenini veya kodunu kimseyle paylaşma.
        </p>
      </section>
    </main>
  )
}
