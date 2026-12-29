'use client'

import { useState, useTransition } from 'react'
import { generateDeveloperAccessKey, setDeveloperAccessKeyActive } from '@/app/actions/settings'

type Props = { prefix: string | null; active: boolean; createdAt: string | null }

export function DeveloperAccessKey({ prefix, active, createdAt }: Props) {
  const [freshKey, setFreshKey] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const hasKey = Boolean(prefix)

  function generate() {
    setError('')
    startTransition(async () => {
      try {
        const result = await generateDeveloperAccessKey()
        setFreshKey(result.accessKey)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Erişim anahtarı oluşturulamadı.')
      }
    })
  }

  function toggle() {
    setError('')
    startTransition(async () => {
      try {
        await setDeveloperAccessKeyActive(!active)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Durum değiştirilemedi.')
      }
    })
  }

  return (
    <section className="dev-card max-w-3xl">
      <h2>Erişim anahtarı</h2>
      <p className="dev-sub">Rastgele oluşturulan anahtar aktif olduğunda paket yükleyebilir ve yayın başvurusu gönderebilirsin. Anahtar yalnızca oluşturulurken bir kez gösterilir.</p>
      <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${active ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>{active ? 'Aktif' : hasKey ? 'Pasif' : 'Oluşturulmadı'}</span>
        {hasKey && <code className="rounded-lg bg-[#eef2f7] px-3 py-1 text-xs">{prefix}…</code>}
        {createdAt && <span className="text-xs text-[#718096]">Oluşturma: {createdAt}</span>}
      </div>
      {freshKey && (
        <div role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
          <p className="font-bold text-emerald-900">Anahtarını şimdi kaydet; tekrar gösterilmeyecek.</p>
          <code className="mt-2 block break-all rounded-lg bg-white p-3 text-xs text-[#172033]">{freshKey}</code>
        </div>
      )}
      {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={generate} disabled={pending} className="dev-btn w-fit disabled:opacity-60">{hasKey ? 'Anahtarı yenile' : 'Anahtar oluştur'}</button>
        {hasKey && <button type="button" onClick={toggle} disabled={pending} className="dev-btn dev-btn-outline w-fit disabled:opacity-60">{active ? 'Pasifleştir' : 'Etkinleştir'}</button>}
      </div>
    </section>
  )
}
