'use client'

import { useEffect, useState } from 'react'
import { RingLoader } from '@/components/ring-loader'
import { STORE_UPDATE_DURATION_SECONDS, STORE_UPDATE_MESSAGES } from '@/lib/store-style'

export function StoreUpdateOverlay() {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const startedAt = Date.now()
    const interval = window.setInterval(() => {
      const next = Math.min(STORE_UPDATE_DURATION_SECONDS, (Date.now() - startedAt) / 1000)
      setElapsed(next)
      if (next >= STORE_UPDATE_DURATION_SECONDS) {
        window.clearInterval(interval)
        window.location.reload()
      }
    }, 250)
    return () => window.clearInterval(interval)
  }, [])

  const phaseDuration = STORE_UPDATE_DURATION_SECONDS / STORE_UPDATE_MESSAGES.length
  const phase = Math.min(STORE_UPDATE_MESSAGES.length - 1, Math.floor(elapsed / phaseDuration))
  const progress = Math.min(100, Math.round((elapsed / STORE_UPDATE_DURATION_SECONDS) * 100))
  const remaining = Math.max(0, Math.ceil(STORE_UPDATE_DURATION_SECONDS - elapsed))

  return (
    <div role="status" aria-live="polite" aria-label="Mağaza güncelleniyor" className="store-update-overlay">
      <div className="store-update-panel">
        <RingLoader size={132} className="store-update-ring" />
        <p key={phase} className="store-update-title">{STORE_UPDATE_MESSAGES[phase]}</p>
        <p className="store-update-caption">Yeni mağaza görünümü hazırlanıyor · {remaining} sn</p>
        <div className="store-update-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Güncelleme ilerlemesi">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>
    </div>
  )
}
