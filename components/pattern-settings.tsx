'use client'

import useSWR from 'swr'
import { useState } from 'react'
import { PatternPad } from '@/components/pattern-pad'

const inputClass =
  'h-11 w-full rounded-xl border border-white/15 bg-[#101116] px-3 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-[#58c8f4] focus:ring-2 focus:ring-[#58c8f4]/20'
const primaryButtonClass =
  'h-11 rounded-xl bg-[#087da8] px-4 text-sm font-bold text-white transition hover:bg-[#09688b] disabled:cursor-not-allowed disabled:opacity-50'
const secondaryButtonClass =
  'h-11 rounded-xl border border-white/15 px-4 text-sm font-semibold text-[#d6e0e6] transition hover:bg-white/5 disabled:cursor-not-allowed disabled:opacity-50'

async function postAuth(path: string, body: unknown) {
  const response = await fetch(`/api/auth${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => null)) as { message?: string } | null
  if (!response.ok) throw new Error(data?.message || 'İşlem tamamlanamadı. Lütfen yeniden dene.')
  return data
}

export function PatternSettings({
  initialEnabled,
  onEnabled,
  showHeading = true,
}: {
  initialEnabled?: boolean
  onEnabled?: () => void
  showHeading?: boolean
}) {
  const shouldFetchStatus = initialEnabled === undefined
  const { data: status } = useSWR<{ patternEnabled: boolean }>(
    shouldFetchStatus ? '/api/auth/pattern/status' : null,
    (url: string) => fetch(url).then((response) => response.json()),
  )

  const [enabledOverride, setEnabledOverride] = useState<boolean | null>(null)
  const enabled = enabledOverride ?? status?.patternEnabled ?? initialEnabled ?? false
  const statusLoading = shouldFetchStatus && status === undefined && enabledOverride === null

  const [password, setPassword] = useState('')
  const [pattern, setPattern] = useState<number[]>([])
  const [confirmPattern, setConfirmPattern] = useState<number[]>([])
  const [confirming, setConfirming] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function resetForms() {
    setPassword('')
    setPattern([])
    setConfirmPattern([])
    setConfirming(false)
    setRemoving(false)
  }

  async function enablePattern() {
    if (pattern.length < 4 || password.length === 0) return
    if (!confirming) {
      setError('')
      setNotice('')
      setConfirming(true)
      setConfirmPattern([])
      return
    }
    if (pattern.join('-') !== confirmPattern.join('-')) {
      setError('Desenler aynı değil. Lütfen onay desenini yeniden çiz.')
      setConfirmPattern([])
      return
    }
    setError('')
    setPending(true)
    try {
      await postAuth('/pattern/enable', { password, pattern })
      setEnabledOverride(true)
      setNotice('Desenli giriş etkinleştirildi. Sonraki girişlerde parolandan sonra bu desen istenecek.')
      resetForms()
      onEnabled?.()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Desen kaydedilemedi.'
      setError(message.includes('Parola') ? 'Parolan hatalı. Deseni yeniden çizmek için parolanı kontrol et.' : message)
      if (message.includes('Parola')) {
        setConfirming(false)
        setPattern([])
        setConfirmPattern([])
      }
    } finally {
      setPending(false)
    }
  }

  async function disablePattern(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    setPending(true)
    try {
      await postAuth('/pattern/disable', { password })
      setEnabledOverride(false)
      setNotice('Desenli giriş kapatıldı.')
      resetForms()
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Desen kaldırılamadı.'
      setError(message.includes('Parola') ? 'Parolan hatalı.' : message)
    } finally {
      setPending(false)
    }
  }

  return (
    <section
      aria-labelledby={showHeading ? 'pattern-settings-heading' : undefined}
      className="mt-6 rounded-2xl border border-white/10 bg-[#14151a] p-5 sm:p-6"
    >
      {showHeading && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">Desenli giriş</p>
            <h3 id="pattern-settings-heading" className="mt-2 text-lg font-bold text-white">
              9 noktalı desen
            </h3>
            <p className="mt-1 max-w-xl text-sm leading-6 text-zinc-400">
              Parolanın ardından 3×3 ızgaradaki noktaları birleştirerek çizdiğin desen istenir. En az 4 nokta kullan.
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              enabled ? 'bg-emerald-400/10 text-emerald-300' : 'bg-white/5 text-zinc-400'
            }`}
          >
            {statusLoading ? 'Kontrol ediliyor' : enabled ? 'Etkin' : 'Kapalı'}
          </span>
        </div>
      )}

      {statusLoading ? (
        <p className="mt-4 text-sm text-zinc-400">Desen durumu kontrol ediliyor…</p>
      ) : enabled ? (
        <div className="mt-4">
          <p className="rounded-xl border border-emerald-300/20 bg-emerald-300/5 p-4 text-sm leading-6 text-emerald-100">
            Girişte parolandan sonra bu deseni çizmen istenir. Deseni yalnızca sen bilmelisin.
          </p>
          {removing ? (
            <form onSubmit={disablePattern} className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="grid flex-1 gap-2 text-sm font-semibold text-zinc-200">
                Kaldırmak için hesap parolan
                <input
                  className={inputClass}
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
              <button disabled={pending} className={primaryButtonClass}>
                {pending ? 'Kaldırılıyor…' : 'Deseni kaldır'}
              </button>
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setRemoving(false)
                  setPassword('')
                  setError('')
                }}
                className={secondaryButtonClass}
              >
                Vazgeç
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => {
                setRemoving(true)
                setPassword('')
                setNotice('')
                setError('')
              }}
              className={`${secondaryButtonClass} mt-4`}
            >
              Deseni kaldır
            </button>
          )}
        </div>
      ) : (
        <div className="mt-5">
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">
            Hesap parolan
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              placeholder="Deseni kaydetmek için parolanı gir"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              disabled={pending}
            />
          </label>

          {confirming ? (
            <div className="mt-5">
              <p id="pattern-confirm-label" className="text-sm font-bold text-white">
                Onay için aynı deseni tekrar çiz
              </p>
              <div className="mt-3 flex justify-center">
                <PatternPad value={confirmPattern} onChange={setConfirmPattern} disabled={pending} labelledBy="pattern-confirm-label" />
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <button
                  type="button"
                  disabled={pending || confirmPattern.length < 4 || password.length === 0}
                  onClick={enablePattern}
                  className={primaryButtonClass}
                >
                  {pending ? 'Kaydediliyor…' : 'Onayla ve kaydet'}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setConfirming(false)
                    setConfirmPattern([])
                    setError('')
                  }}
                  className={secondaryButtonClass}
                >
                  Deseni yeniden çiz
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5">
              <p id="pattern-draw-label" className="text-sm font-bold text-white">
                Kullanmak istediğin deseni çiz
              </p>
              <div className="mt-3 flex justify-center">
                <PatternPad value={pattern} onChange={setPattern} disabled={pending} labelledBy="pattern-draw-label" />
              </div>
              <button
                type="button"
                disabled={pending || pattern.length < 4 || password.length === 0}
                onClick={enablePattern}
                className={`${primaryButtonClass} mt-4`}
              >
                Devam et
              </button>
              {pattern.length < 4 && (
                <p className="mt-2 text-xs text-zinc-500">Desen en az 4 noktadan oluşmalı.</p>
              )}
            </div>
          )}
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="mt-4 rounded-xl border border-emerald-300/20 bg-emerald-300/5 px-4 py-3 text-sm leading-6 text-emerald-100">
          {notice}
        </p>
      )}
    </section>
  )
}
