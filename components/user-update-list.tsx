'use client'

import { startStoreUpdateDownload } from '@/app/actions/updates'
import { RingLoader } from '@/components/ring-loader'
import { useState } from 'react'
import { Check, Download, PackageCheck } from 'lucide-react'

type Release = { id: string; version: string; title: string; releaseNotes: string; packageFileName: string; packageFormat: string; publishedAt: Date | null }
type AccountRecord = { updateId: string; requestedAt: Date; status: string }

export function UserUpdateList({ releases, accountRecords }: { releases: Release[]; accountRecords: AccountRecord[] }) {
  const [activeId, setActiveId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const recorded = new Map(accountRecords.map((record) => [record.updateId, record]))

  async function startDownload(release: Release) {
    setActiveId(release.id)
    setError('')
    setNotice('')
    try {
      const result = await startStoreUpdateDownload(release.id)
      setNotice(`v${result.version} isteği hesabına kaydedildi. İndirme başlatılıyor.`)
      window.location.assign(result.url)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Güncelleme başlatılamadı.')
    } finally {
      setActiveId('')
    }
  }

  if (releases.length === 0) return <div className="rounded-2xl border border-white/10 bg-[#14151a] p-6 text-sm text-[#a1a1aa]">Şu anda yayımlanmış bir güncelleme yok.</div>

  return <div className="grid gap-4">
    {error && <p role="alert" className="rounded-xl border border-rose-400/30 bg-rose-950/30 p-4 text-sm text-rose-200">{error}</p>}
    {notice && <p role="status" className="rounded-xl border border-emerald-400/30 bg-emerald-950/30 p-4 text-sm text-emerald-200">{notice}</p>}
    {releases.map((release) => {
      const record = recorded.get(release.id)
      return <article key={release.id} className="rounded-2xl border border-[#292a31] bg-[#14151a] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.14em] text-[#8ce1ff]">{release.packageFormat} · v{release.version}</p><h2 className="mt-2 text-xl font-black text-white">{release.title}</h2><p className="mt-3 max-w-3xl whitespace-pre-wrap text-sm leading-6 text-[#c5c5cc]">{release.releaseNotes}</p><p className="mt-3 text-xs text-[#8f929d]">Yayımlandı: {release.publishedAt ? new Date(release.publishedAt).toLocaleDateString('tr-TR') : 'Tarih bilgisi yok'} · {release.packageFileName}</p></div>{record && <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-950/30 px-3 py-1.5 text-xs font-bold text-emerald-200"><Check aria-hidden="true" className="size-3.5" /> İndirme isteği kaydedildi · {new Date(record.requestedAt).toLocaleString('tr-TR')}</span>}</div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4"><p className="flex items-start gap-2 text-xs leading-5 text-[#a1a1aa]"><PackageCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-[#58c8f4]" /> Kurulum yaklaşık 2–5 dakika sürebilir. İndirme/başlatma hesabına kaydedilir; Windows kurulum onayını cihazında tamamla.</p><button type="button" onClick={() => void startDownload(release)} disabled={Boolean(activeId)} aria-busy={activeId === release.id} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#58c8f4] px-4 text-sm font-extrabold text-[#07121a] transition hover:bg-[#8de4ff] disabled:cursor-wait disabled:opacity-60">{activeId === release.id ? <><RingLoader size={25} /> Hazırlanıyor</> : <><Download aria-hidden="true" className="size-4" /> {record ? 'Yeniden indir' : 'Güncellemeyi indir'}</>}</button></div>
      </article>
    })}
  </div>
}
