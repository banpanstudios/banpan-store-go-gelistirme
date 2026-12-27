'use client'

import { adminReplyToReview } from '@/app/actions/admin'
import { useState, useTransition, type FormEvent } from 'react'

type AdminReview = {
  id: string
  appName: string | null
  appSlug: string | null
  userName: string | null
  rating: number
  comment: string
  developerReply: string | null
  createdAt: Date
}

export function AdminReviewManager({ reviews }: { reviews: AdminReview[] }) {
  const [notice, setNotice] = useState('')
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  function handleSubmit(event: FormEvent<HTMLFormElement>, reviewId: string) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setNotice('')
    setPendingId(reviewId)
    startTransition(async () => {
      try {
        await adminReplyToReview(data)
        setNotice('Yanıt kaydedildi ve kullanıcıya bildirim gönderildi.')
      } catch (cause) {
        setNotice(cause instanceof Error ? cause.message : 'Yanıt kaydedilemedi.')
      } finally {
        setPendingId(null)
      }
    })
  }

  return (
    <section id="admin-review-replies" className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="admin-review-replies-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="admin-review-replies-title" className="text-xl font-black">Yorumlara yanıt ver</h2>
          <p className="mt-1 text-sm text-slate-600">Son yorumları incele, yanıt yaz. Yanıt uygulama sayfasında “Geliştirici yanıtı” olarak görünür ve kullanıcıya bildirim gider.</p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{reviews.length} yorum</span>
      </div>
      {notice ? <p role="status" className="mt-4 rounded-xl bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-800">{notice}</p> : null}
      {reviews.length === 0 ? (
        <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">Henüz yorum yok.</p>
      ) : (
        <ul className="mt-5 grid gap-3">
          {reviews.map((review) => (
            <li key={review.id} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-slate-900">{review.appName ?? 'Uygulama'} · {review.userName ?? 'Kullanıcı'}</p>
                  <p className="mt-0.5 text-xs text-slate-500"><span className="text-amber-500">{'★'.repeat(review.rating)}</span><span className="text-slate-300">{'★'.repeat(5 - review.rating)}</span> · {new Date(review.createdAt).toLocaleString('tr-TR')}</p>
                </div>
                {review.appSlug ? <a href={`/apps/${review.appSlug}`} target="_blank" rel="noreferrer" className="text-xs font-bold text-blue-700 underline underline-offset-2">Uygulama sayfası</a> : null}
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-700">{review.comment}</p>
              {review.developerReply ? <p className="mt-2 rounded-xl bg-slate-50 p-3 text-sm text-slate-600"><b className="text-slate-800">Mevcut yanıt:</b> {review.developerReply}</p> : null}
              <form onSubmit={(event) => handleSubmit(event, review.id)} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                <input type="hidden" name="reviewId" value={review.id} />
                <label className="sr-only" htmlFor={`admin-reply-${review.id}`}>Yanıt</label>
                <input id={`admin-reply-${review.id}`} name="reply" required minLength={3} maxLength={1000} defaultValue={review.developerReply ?? ''} placeholder="Yanıtını yaz…" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 px-3 text-sm text-slate-900" />
                <button disabled={pendingId === review.id} className="h-11 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white disabled:opacity-60">{pendingId === review.id ? 'Kaydediliyor…' : review.developerReply ? 'Yanıtı güncelle' : 'Yanıtla'}</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
