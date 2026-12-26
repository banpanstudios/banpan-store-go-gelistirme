'use client'

import { claimDailyCrex } from '@/app/actions/crex'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Coins } from 'lucide-react'

export function DailyCrexClaim() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [availableAt, setAvailableAt] = useState<string | null>(null)
  const [notice, setNotice] = useState('')

  async function claim() {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      const result = await claimDailyCrex()
      setAvailableAt(result.availableAt)
      if (result.claimed) {
        setNotice(`Kazandın: ${result.amount.toLocaleString('tr-TR')} Crex. Yeni ödül 12 saat sonra açılır.`)
        router.refresh()
      } else {
        setNotice(`Bir sonraki ödül ${new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(result.availableAt))} saatinde hazır.`)
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Crex ödülü şu anda alınamadı.')
    } finally {
      setBusy(false)
    }
  }

  const coolingDown = Boolean(availableAt && new Date(availableAt).getTime() > Date.now())
  return <div className="mt-5 flex flex-wrap items-center gap-3">
    <button type="button" onClick={claim} disabled={busy || coolingDown} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#08090b] px-4 text-sm font-bold text-white ring-1 ring-white/15 disabled:cursor-not-allowed disabled:opacity-50">
      <Coins aria-hidden="true" className="size-4" />{busy ? 'Ödül alınıyor…' : coolingDown ? 'Günlük ödül alındı' : 'Günlük Crex ödülünü al'}
    </button>
    <p role="status" aria-live="polite" className="text-xs leading-5 text-zinc-400">{notice || 'Her 12 saatte bir rastgele 3–10.000 Crex kazan.'}</p>
  </div>
}
