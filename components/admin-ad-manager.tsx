'use client'

import { approveStoreAd, rejectStoreAd } from '@/app/actions/admin'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { Check, Megaphone, X } from 'lucide-react'

type ManagedAd = {
  id: string
  userId: string
  userName: string | null
  userEmail: string | null
  title: string
  tagline: string
  imageUrl: string | null
  targetUrl: string
  hours: number
  ratePerHour: number
  totalCost: number
  status: string
  rejectionReason: string | null
  startsAt: Date | string | null
  endsAt: Date | string | null
  createdAt: Date | string
}

const inputClass = 'h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className={`${inputClass} min-w-36`} /></label>
}

function formatDate(value: Date | string | null) {
  if (!value) return ''
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

function statusInfo(ad: ManagedAd) {
  if (ad.status === 'pending') return { label: 'İnceleme bekliyor', className: 'bg-amber-50 text-amber-800' }
  if (ad.status === 'approved') {
    if (ad.endsAt && new Date(ad.endsAt).getTime() <= Date.now()) return { label: 'Süresi doldu', className: 'bg-slate-100 text-slate-600' }
    return { label: 'Yayında', className: 'bg-emerald-50 text-emerald-800' }
  }
  if (ad.status === 'rejected') return { label: 'Reddedildi · iade edildi', className: 'bg-rose-50 text-rose-800' }
  if (ad.status === 'cancelled') return { label: 'İptal · iade edildi', className: 'bg-slate-100 text-slate-600' }
  return { label: 'Sona erdi', className: 'bg-slate-100 text-slate-600' }
}

export function AdminAdManager({ ads }: { ads: ManagedAd[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [activeId, setActiveId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const pendingAds = ads.filter((ad) => ad.status === 'pending')
  const historyAds = ads.filter((ad) => ad.status !== 'pending')

  function handleApprove(adId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const data = new FormData(event.currentTarget)
    setActiveId(adId)
    startTransition(async () => {
      try {
        await approveStoreAd(adId, data)
        setNotice('Reklam onaylandı ve ana sayfadaki sponsorlu alanda yayına alındı.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Reklam onaylanamadı.')
      } finally {
        setActiveId(null)
      }
    })
  }

  function handleReject(adId: string, event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const data = new FormData(event.currentTarget)
    setActiveId(adId)
    startTransition(async () => {
      try {
        await rejectStoreAd(adId, data)
        setNotice('Reklam reddedildi; ücret yayıncının Crex hesabına iade edildi.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Reklam reddedilemedi.')
      } finally {
        setActiveId(null)
      }
    })
  }

  return (
    <section id="admin-ad-review" className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="admin-ad-review-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Sponsorlu reklamlar</p>
          <h2 id="admin-ad-review-title" className="mt-2 text-xl font-black">Reklam incelemeleri</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">Yayıncılar reklamlarını Crex ile öder (1 saat = belirlenen Crex ücreti). Kabul edilen reklamlar ana sayfanın sağındaki sponsorlu alanda gösterilir; reddedilenlerin ücreti otomatik iade edilir.</p>
        </div>
        <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">{pendingAds.length} bekleyen</span>
      </header>

      {error ? <p role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p> : null}

      {pendingAds.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">İnceleme bekleyen reklam yok.</p> : <div className="mt-5 grid gap-4">
        {pendingAds.map((ad) => (
          <article key={ad.id} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Megaphone aria-hidden="true" className="size-4 text-blue-700" />
                  <h3 className="text-lg font-extrabold">{ad.title}</h3>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{ad.hours} saat · {ad.totalCost} Crex</span>
                </div>
                <p className="mt-1 text-sm leading-6 text-slate-700">{ad.tagline}</p>
                <p className="mt-1 text-xs text-slate-500">Yayıncı: {ad.userName ?? 'Hesap'} ({ad.userEmail ?? ad.userId}) · {ad.hours} sa × {ad.ratePerHour} Crex · Başvuru {formatDate(ad.createdAt)}</p>
                <a href={ad.targetUrl} target="_blank" rel="noreferrer" className="mt-1 inline-block break-all text-xs font-bold text-blue-700 underline">{ad.targetUrl}</a>
              </div>
              {ad.imageUrl ? <img src={ad.imageUrl} alt={`${ad.title} reklam görseli`} className="h-24 w-40 rounded-xl border border-slate-200 object-cover" /> : null}
            </div>
            <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 lg:grid-cols-2">
              <form onSubmit={(event) => handleApprove(ad.id, event)} className="flex flex-wrap items-end gap-3">
                <SecurityPassword />
                <button disabled={pending && activeId === ad.id} className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-50">
                  <Check aria-hidden="true" className="size-4" /> Kabul et ve yayınla
                </button>
                <span className="self-center text-xs text-slate-500">{ad.hours} saat yayında kalır.</span>
              </form>
              <form onSubmit={(event) => handleReject(ad.id, event)} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
                <label className="grid gap-1 text-xs font-semibold text-slate-500">Ret gerekçesi (yayıncıya gider, Crex iade edilir)
                  <textarea name="reason" required minLength={5} maxLength={500} rows={2} className="w-full rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" placeholder="Örn. Hedef sayfa mağaza kurallarına uygun değil." />
                </label>
                <div className="flex flex-wrap items-end gap-2">
                  <SecurityPassword />
                  <button disabled={pending && activeId === ad.id} className="inline-flex h-10 items-center gap-2 rounded-xl border border-rose-200 px-4 text-sm font-bold text-rose-700 disabled:opacity-50">
                    <X aria-hidden="true" className="size-4" /> Reddet ve iade et
                  </button>
                </div>
              </form>
            </div>
          </article>
        ))}
      </div>}

      {historyAds.length > 0 ? (
        <div className="mt-7">
          <h3 className="text-sm font-black uppercase tracking-wide text-slate-500">Reklam geçmişi</h3>
          <div className="mt-3 grid gap-2">
            {historyAds.slice(0, 20).map((ad) => {
              const status = statusInfo(ad)
              return (
                <article key={ad.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3">
                  <div className="min-w-0">
                    <p className="font-extrabold">{ad.title} <span className="text-xs font-semibold text-slate-500">· {ad.userName ?? ad.userId}</span></p>
                    <p className="text-xs text-slate-500">{ad.hours} sa × {ad.ratePerHour} Crex = {ad.totalCost} Crex{ad.startsAt ? ` · ${formatDate(ad.startsAt)}` : ''}{ad.endsAt ? ` → ${formatDate(ad.endsAt)}` : ''}</p>
                    {ad.rejectionReason ? <p className="mt-1 text-xs text-rose-700">Ret gerekçesi: {ad.rejectionReason}</p> : null}
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${status.className}`}>{status.label}</span>
                </article>
              )
            })}
          </div>
        </div>
      ) : null}
    </section>
  )
}
