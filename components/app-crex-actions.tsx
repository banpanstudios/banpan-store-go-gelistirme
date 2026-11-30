'use client'

import { useState, useTransition } from 'react'
import { buyAppWithCrex, recordAppDownload } from '@/app/actions/crex'

export function AppCrexActions({ appId, packageAvailable, price, purchased, isOwner }: { appId: string; packageAvailable: boolean; price: number; purchased: boolean; isOwner: boolean }) {
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()
  function download() {
    startTransition(async () => {
      try {
        const url = await recordAppDownload(appId)
        window.location.assign(url)
        setMessage('İndirme başlatıldı. +2 Crex hesabına eklendi (uygulama başına bir kez).')
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'İndirme başlatılamadı.')
      }
    })
  }
  function purchase() {
    startTransition(async () => {
      try {
        await buyAppWithCrex(appId)
        setMessage('Satın alma tamamlandı. +4 Crex kazandın.')
        window.location.reload()
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Satın alma tamamlanamadı.')
      }
    })
  }
  return <div className="mt-8 flex flex-wrap items-center gap-3">{price > 0 && !purchased && <button type="button" onClick={purchase} disabled={pending || isOwner} className="rounded-xl bg-white px-5 py-3 text-sm font-black text-[#1769e0] disabled:opacity-60">{isOwner ? 'Geliştirici hesabı' : `${price} Crex ile satın al`}</button>}{price > 0 && purchased && <span className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white">Satın alındı</span>}{packageAvailable && (price === 0 || purchased) && <button type="button" onClick={download} disabled={pending} className="rounded-xl bg-white px-5 py-3 text-sm font-black text-[#1769e0] disabled:opacity-60">Uygulamayı indir · +2 Crex</button>}{message && <span role="status" className="text-sm font-semibold text-white">{message}</span>}</div>
}
