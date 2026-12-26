'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { buyAppWithCrex } from '@/app/actions/crex'

export function AppCrexActions({ appId, packageAvailable, price, purchased, isOwner, isSignedIn }: { appId: string; packageAvailable: boolean; price: number; purchased: boolean; isOwner: boolean; isSignedIn: boolean }) {
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()
  function download() {
    window.location.assign(`/api/apps/${encodeURIComponent(appId)}/download`)
  }
  function purchase() {
    startTransition(async () => {
      try {
        const result = await buyAppWithCrex(appId)
        setMessage(result.purchaseReward > 0 ? `Satın alma tamamlandı. +${result.purchaseReward} Opss şuanda puan kazanılamıyor` : 'Satın alma tamamlandı.')
        window.location.reload()
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Satın alma tamamlanamadı.')
      }
    })
  }
  return <div className="mt-8 flex flex-wrap items-center gap-3">{!isSignedIn && (packageAvailable || price > 0) && <Link href="/sign-in" className="rounded-xl bg-white px-5 py-3 text-sm font-black text-[#1769e0]">Giriş yapıp devam et</Link>}{isSignedIn && price > 0 && !purchased && <button type="button" onClick={purchase} disabled={pending || isOwner} className="rounded-xl bg-white px-5 py-3 text-sm font-black text-[#1769e0] disabled:opacity-60">{isOwner ? 'Geliştirici hesabı' : `${price} Crex ile satın al`}</button>}{isSignedIn && price > 0 && purchased && <span className="rounded-xl bg-white/15 px-5 py-3 text-sm font-bold text-white">Satın alındı</span>}{isSignedIn && packageAvailable && (price === 0 || purchased) && <button type="button" onClick={download} disabled={pending} className="rounded-xl bg-white px-5 py-3 text-sm font-black text-[#1769e0] disabled:opacity-60">Uygulamayı indir</button>}{message && <span role="status" className="text-sm font-semibold text-white">{message}</span>}</div>
}
