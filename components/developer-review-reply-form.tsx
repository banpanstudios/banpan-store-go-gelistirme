'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { replyToReview } from '@/app/actions/reviews'

export function DeveloperReviewReplyForm({ reviewId, initialReply }: { reviewId: string; initialReply: string }) {
  const router = useRouter()
  const [reply, setReply] = useState(initialReply)
  const [message, setMessage] = useState('')
  const [pending, startTransition] = useTransition()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(async () => {
      try {
        await replyToReview(formData)
        setMessage('Yanıt kaydedildi.')
        router.refresh()
      } catch (error) {
        setMessage(error instanceof Error ? error.message : 'Yanıt kaydedilemedi.')
      }
    })
  }

  return <form onSubmit={submit} className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto]">
    <input type="hidden" name="reviewId" value={reviewId} />
    <label htmlFor={`review-reply-${reviewId}`} className="sr-only">Yorum yanıtı</label>
    <input id={`review-reply-${reviewId}`} name="reply" value={reply} onChange={(event) => setReply(event.target.value)} required minLength={3} maxLength={1000} placeholder="Kısa ve yapıcı bir yanıt yaz…" className="min-h-11 min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring" />
    <button type="submit" disabled={pending} className="dev-btn min-h-11 disabled:cursor-wait disabled:opacity-60">{pending ? 'Kaydediliyor…' : initialReply ? 'Yanıtı güncelle' : 'Yanıtla'}</button>
    {message && <p role="status" className="text-xs text-muted-foreground sm:col-span-2">{message}</p>}
  </form>
}
