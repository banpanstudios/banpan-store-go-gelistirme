'use client'

import { authClient } from '@/lib/auth-client'
import QRCode from 'react-qr-code'
import { useState } from 'react'

const inputClass = 'h-11 w-full rounded-xl border border-white/15 bg-[#101116] px-3 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-[#58c8f4] focus:ring-2 focus:ring-[#58c8f4]/20'

export function TwoFactorSettings({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled)
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [totpUri, setTotpUri] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  async function startSetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = await authClient.twoFactor.enable({ password, method: 'totp', issuer: 'BANPAN Store Go' })
      if (result.error) setError('Kurulum başlatılamadı. Parolanı kontrol edip yeniden dene.')
      else if (result.data?.method === 'totp') {
        setTotpUri(result.data.totpURI)
        setRecoveryCodes(result.data.backupCodes)
      }
    } catch {
      setError('Kurulum başlatılamadı. Lütfen daha sonra yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  async function verifySetup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setPending(true)
    try {
      const result = await authClient.twoFactor.verifyTotp({ code: code.replace(/\s/g, '') })
      if (result.error) setError('Kod doğrulanamadı. Authenticator uygulamasındaki güncel 6 haneli kodu gir.')
      else {
        setEnabled(true)
        setTotpUri('')
        setCode('')
      }
    } catch {
      setError('Kod doğrulanamadı. Lütfen yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  async function disable(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!window.confirm('Authenticator doğrulamasını kapatmak istediğine emin misin?')) return
    setError('')
    setPending(true)
    try {
      const result = await authClient.twoFactor.disable({ password })
      if (result.error) setError('Doğrulama kapatılamadı. Parolanı kontrol edip yeniden dene.')
      else {
        setEnabled(false)
        setPassword('')
        setRecoveryCodes([])
      }
    } catch {
      setError('Doğrulama kapatılamadı. Lütfen daha sonra yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  const manualKey = totpUri ? new URL(totpUri).searchParams.get('secret') : null

  return (
    <section aria-labelledby="two-factor-heading" className="mt-8 rounded-2xl border border-white/10 bg-[#14151a] p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">Giriş güvenliği</p>
          <h3 id="two-factor-heading" className="mt-2 text-lg font-bold text-white">İki adımlı doğrulama</h3>
          <p className="mt-1 max-w-xl text-sm leading-6 text-zinc-400">Google Authenticator veya Microsoft Authenticator ile oluşturulan tek kullanımlık kod, paroladan sonra istenir.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${enabled ? 'bg-emerald-400/10 text-emerald-300' : 'bg-white/5 text-zinc-400'}`}>{enabled ? 'Etkin' : 'Kapalı'}</span>
      </div>

      {enabled ? (
        <form onSubmit={disable} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="grid flex-1 gap-2 text-sm font-semibold text-zinc-200">Onay için parolanız<input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button disabled={pending} className="h-11 rounded-xl border border-rose-300/25 px-4 text-sm font-bold text-rose-200 transition hover:bg-rose-300/10 disabled:opacity-50">{pending ? 'İşleniyor…' : '2FA’yı kapat'}</button>
        </form>
      ) : totpUri ? (
        <div className="mt-5 grid gap-5 lg:grid-cols-[auto_1fr]">
          <div className="w-fit rounded-2xl bg-white p-4"><QRCode value={totpUri} size={176} aria-label="Authenticator uygulamasıyla taranacak BANPAN Store Go QR kodu" /></div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white">1. Authenticator uygulamasında QR kodu tara</p>
            <p className="mt-1 text-sm leading-6 text-zinc-400">Google Authenticator veya Microsoft Authenticator içinde hesap ekle seçeneğini kullan. Kamera kullanılamıyorsa bu kurulum anahtarını elle gir:</p>
            <div className="mt-3 break-all rounded-xl border border-white/10 bg-[#101116] p-3 font-mono text-sm text-[#8ce1ff]">{manualKey}</div>
            <form onSubmit={verifySetup} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="grid flex-1 gap-2 text-sm font-semibold text-zinc-200">2. Uygulamadaki 6 haneli kod<input className={inputClass} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} required /></label>
              <button disabled={pending || code.length !== 6} className="h-11 rounded-xl bg-[#087da8] px-4 text-sm font-bold text-white transition hover:bg-[#09688b] disabled:opacity-50">{pending ? 'Doğrulanıyor…' : 'Kurulumu doğrula'}</button>
            </form>
            {recoveryCodes.length > 0 && <div className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/5 p-4"><h4 className="font-bold text-amber-100">Kurtarma kodlarını güvenli yerde sakla</h4><p className="mt-1 text-xs leading-5 text-zinc-400">Her kod yalnızca bir kez kullanılabilir. Bu pencereyi kapatmadan önce kodları kaydet.</p><ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm text-amber-100 sm:grid-cols-4">{recoveryCodes.map((backupCode) => <li key={backupCode} className="rounded-lg bg-black/20 px-2 py-1.5 text-center">{backupCode}</li>)}</ul></div>}
          </div>
        </div>
      ) : (
        <form onSubmit={startSetup} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="grid flex-1 gap-2 text-sm font-semibold text-zinc-200">Hesap parolanız<input className={inputClass} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required /></label>
          <button disabled={pending} className="h-11 rounded-xl bg-[#087da8] px-4 text-sm font-bold text-white transition hover:bg-[#09688b] disabled:opacity-50">{pending ? 'Hazırlanıyor…' : 'Authenticator bağla'}</button>
        </form>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">{error}</p>}
    </section>
  )
}
