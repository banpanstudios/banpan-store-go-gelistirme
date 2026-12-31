'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Star } from 'lucide-react'

export type PlayApp = {
  id: string
  slug: string
  name: string
  category: string
  description: string
  developerName: string
  developerLogo?: string | null
  developerVerified?: boolean | null
  developerBadge?: string | null
  downloadCount: number
  reviewCount: number
  rating?: number | null
  packageUrl?: string | null
  version?: string | null
}

const iconTones = ['play-icon-blue', 'play-icon-green', 'play-icon-slate', 'play-icon-teal']

export function iconTone(seed: string) {
  let hash = 0
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) % 100000
  return iconTones[hash % iconTones.length]
}

export function formatCompact(value: number) {
  if (!Number.isFinite(value) || value <= 0) return '0'
  return new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
}

export function ratingLabel(app: PlayApp) {
  if (app.reviewCount <= 0 || typeof app.rating !== 'number' || app.rating <= 0) return null
  return app.rating.toLocaleString('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}

export function PlayAppIcon({ app, size = 'lg' }: { app: PlayApp; size?: 'xs' | 'sm' | 'lg' }) {
  const [failed, setFailed] = useState(false)
  const imageRef = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const image = imageRef.current
    setFailed(Boolean(image && image.complete && image.naturalWidth === 0))
  }, [app.developerLogo])
  const sizeClass = size === 'lg' ? '' : size === 'sm' ? ' is-sm' : ' is-xs'
  const showImage = Boolean(app.developerLogo) && !failed
  return (
    <span aria-hidden="true" className={`play-app-icon ${iconTone(app.id || app.name)}${sizeClass}`}>
      {showImage ? <img ref={imageRef} src={app.developerLogo ?? undefined} alt="" loading="lazy" onError={() => setFailed(true)} /> : app.name.slice(0, 1).toLocaleUpperCase('tr-TR')}
    </span>
  )
}

export function PlayRating({ app }: { app: PlayApp }) {
  const rating = ratingLabel(app)
  return (
    <span className="play-rating">
      <Star aria-hidden="true" /> {rating ?? 'Yeni'}
    </span>
  )
}

export function PlayAppCard({ app }: { app: PlayApp }) {
  return (
    <Link href={`/apps/${app.slug}`} className="play-app-card">
      <PlayAppIcon app={app} />
      <span className="block min-w-0">
        <span className="play-app-name">{app.name}</span>
        <span className="play-app-meta block">{app.developerName}</span>
        <span className="play-app-meta flex items-center gap-1.5">
          <PlayRating app={app} />
          <span className="play-dot-sep" aria-hidden="true">•</span>
          <span className="truncate">{app.category}</span>
        </span>
      </span>
    </Link>
  )
}

export function PlayAppRow({ app, action, onDeveloperClick, developerPanel }: { app: PlayApp; action?: ReactNode; onDeveloperClick?: (name: string) => void; developerPanel?: ReactNode }) {
  const rating = ratingLabel(app)
  return (
    <div className="play-row">
      <Link href={`/apps/${app.slug}`} className="shrink-0 rounded-[1rem] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--play-link)]" aria-label={`${app.name} ayrıntıları`}>
        <PlayAppIcon app={app} size="sm" />
      </Link>
      <div className={`play-row-main${developerPanel ? ' has-developer-panel' : ''}`}>
        <div className="play-row-summary">
          <Link href={`/apps/${app.slug}`} className="play-row-name">
            {app.name}
          </Link>
          <p className="play-row-dev">
            {onDeveloperClick ? (
              <button type="button" className="text-left hover:underline" onClick={() => onDeveloperClick(app.developerName)}>
                {app.developerName}
              </button>
            ) : (
              app.developerName
            )}
            {app.developerVerified ? ' · Doğrulanmış yayıncı' : ''}
          </p>
          <p className="play-row-meta">
            {rating ? (
              <>
                <span className="play-rating">
                  <Star aria-hidden="true" /> {rating}
                </span>
                <span className="play-dot-sep" aria-hidden="true">•</span>
              </>
            ) : null}
            <span>{app.category}</span>
            <span className="play-dot-sep" aria-hidden="true">•</span>
            <span>{app.downloadCount > 0 ? `${formatCompact(app.downloadCount)} indirme` : 'Yeni'}</span>
          </p>
        </div>
        {developerPanel ? <div className="play-row-developer">{developerPanel}</div> : null}
      </div>
      {action ? <div className="play-row-action">{action}</div> : null}
    </div>
  )
}

export function PlayInstallAction({ app }: { app: PlayApp }) {
  if (app.packageUrl) {
    return (
      <a href={`/api/apps/${app.id}/download`} className="play-btn">
        Yükle
      </a>
    )
  }
  return (
    <Link href={`/apps/${app.slug}`} className="play-btn play-btn-outline">
      İncele
    </Link>
  )
}
