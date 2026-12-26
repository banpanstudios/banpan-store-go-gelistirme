'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { RingLoader } from '@/components/ring-loader'
import { ADMIN_PORTAL_REDIRECT_STEPS } from '@/lib/admin-portal'

const STEP_REVEAL_MS = 420

export function AdminPortalRedirect({
  target,
  durationSeconds,
  showReturnLink = false,
}: {
  target: string
  durationSeconds: number
  showReturnLink?: boolean
}) {
  const [remaining, setRemaining] = useState(durationSeconds)
  const [visibleSteps, setVisibleSteps] = useState(1)

  useEffect(() => {
    const timers = ADMIN_PORTAL_REDIRECT_STEPS.slice(1).map((_, index) =>
      window.setTimeout(() => setVisibleSteps(index + 2), (index + 1) * STEP_REVEAL_MS),
    )
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [])

  useEffect(() => {
    const startedAt = Date.now()
    const interval = window.setInterval(() => {
      const left = Math.max(0, durationSeconds - Math.floor((Date.now() - startedAt) / 1000))
      setRemaining(left)
      if (left <= 0) {
        window.clearInterval(interval)
        window.location.replace(target)
      }
    }, 200)
    return () => window.clearInterval(interval)
  }, [target, durationSeconds])

  const progress = durationSeconds > 0 ? Math.round(((durationSeconds - remaining) / durationSeconds) * 100) : 100

  return (
    <main aria-label="Yönetici yönlendirmesi" className="portal-redirect-screen">
      <div className="portal-redirect-panel">
        <RingLoader size={120} className="portal-redirect-ring" />
        <ol className="portal-redirect-steps" aria-label="Yönlendirme adımları">
          {ADMIN_PORTAL_REDIRECT_STEPS.map((step, index) => (
            <li key={step} data-visible={index < visibleSteps} className="portal-redirect-step">
              <span aria-hidden="true" className="portal-redirect-step-mark">&gt;</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <div
          className="portal-redirect-progress"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
          aria-label="Yönlendirme ilerlemesi"
        >
          <span style={{ width: `${progress}%` }} />
        </div>
        <p role="status" aria-live="polite" className="portal-redirect-status">
          {remaining} saniye içinde yönlendirileceksin
        </p>
        {showReturnLink && (
          <Link href="/sign-in" className="portal-redirect-link">
            Giriş ekranına dön
          </Link>
        )}
      </div>
    </main>
  )
}
