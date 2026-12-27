'use client'

import { useState, type FormEvent } from 'react'

export function LisaPasswordReset({ onDone }: { onDone?: (message: string) => void }) {
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [complete, setComplete] = useState(false)
  const [pending, setPending] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password !== confirm) {
      setError('Yeni şifre alanları eşleşmiyor.')
      return
    }
    setPending(true)
    try {
      const response = await fetch('/api/store-assistant/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, newPassword: password }),
      })
      const result = await response.json() as { ok?: boolean; error?: string }
      if (!response.ok || !result.ok) {
        setError(result.error ?? 'Şifre güncellenemedi. Kodu kontrol edip tekrar dene.')
        return
      }
      setComplete(true)
      setCode('')
      setPassword('')
      setConfirm('')
      onDone?.('Şifrem başarıyla güncellendi.')
    } catch {
      setError('İstek tamamlanamadı. Bağlantını kontrol edip yeniden dene.')
    } finally {
      setPending(false)
    }
  }

  if (complete) {
    return <div className="lisa-reset-panel" role="status"><p className="lisa-reset-title">Şifren güncellendi</p><p className="lisa-reset-note">Yeni şifrenle giriş yapabilirsin. Bu pencereyi kapatabilirsin.</p></div>
  }

  return (
    <form onSubmit={submit} className="lisa-reset-panel" aria-label="Güvenli şifre sıfırlama">
      <div>
        <p className="lisa-reset-title">Güvenli şifre sıfırlama</p>
        <p className="lisa-reset-note">Authenticator uygulamandaki güncel 6 haneli kodu ve yeni şifreni gir. Bu bilgiler sohbete gönderilmez.</p>
      </div>
      <label className="lisa-reset-field" htmlFor="lisa-reset-code">6 haneli güvenlik kodu
        <input id="lisa-reset-code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="000000" />
      </label>
      <label className="lisa-reset-field" htmlFor="lisa-reset-password">Yeni şifre
        <input id="lisa-reset-password" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="En az 8 karakter" />
      </label>
      <label className="lisa-reset-field" htmlFor="lisa-reset-confirm">Yeni şifreyi doğrula
        <input id="lisa-reset-confirm" type="password" autoComplete="new-password" minLength={8} maxLength={128} required value={confirm} onChange={(event) => setConfirm(event.target.value)} placeholder="Yeni şifreyi tekrar yaz" />
      </label>
      {error ? <p role="alert" className="lisa-reset-error">{error}</p> : null}
      <button type="submit" disabled={pending || code.length !== 6 || password.length < 8} className="lisa-reset-submit">{pending ? 'Doğrulanıyor…' : 'Kodu doğrula ve şifreyi değiştir'}</button>
    </form>
  )
}
