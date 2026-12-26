'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { RingLoader } from '@/components/ring-loader'

const REDIRECT_SECONDS = 15

export function AdminPortalRedirect({ target, host }: { target: string; host: string }) {
  const [remaining, setRemaining] = useState(REDIRECT_SECONDS)

  useEffect(() => {
    const startedAt = Date.now()
    const interval = window.setInterval(() => {
      const left = Math.max(0, REDIRECT_SECONDS - Math.floor((Date.now() - startedAt) / 1000))
      setRemaining(left)
      if (left <= 0) {
        window.clearInterval(interval)
        window.location.replace(target)
      }
    }, 250)
    return () => window.clearInterval(interval)
  }, [target])

  const progress = Math.round(((REDIRECT_SECONDS - remaining) / REDIRECT_SECONDS) * 100)

  return (
    <main aria-label="Yönetici girişine yönlendirme" className="store-update-overlay">
      <div className="store-update-panel">
        <RingLoader size={140} className="store-update-ring" />
        <h1 className="store-update-title">Yönlendiriliyorsun</h1>
        <p className="store-update-caption">Yönetici girişi <b className="font-bold text-slate-200">{host}</b> adresinde açılacak. Kullanıcı adını ve şifreni orada girdikten sonra mağaza yönetim paneline geri döneceksin.</p>
        <div className="store-update-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Yönlendirme ilerlemesi">
          <span style={{ width: `${progress}%` }} />
        </div>
        <p role="status" aria-live="polite" className="store-update-caption">{remaining} saniye içinde yönlendirileceksin</p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <a href={target} className="rounded-xl bg-[#58c8f4] px-4 py-2.5 text-sm font-extrabold text-[#06121a] transition hover:bg-[#8ce1ff]">Şimdi yönlendir</a>
          <Link href="/sign-in" className="rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-slate-200 transition hover:border-white/35">Giriş ekranına dön</Link>
        </div>
      </div>
    </main>
  )
}
