'use client'

import { useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { submitPollVote } from '@/app/actions/polls'

type PollOption = { id: string; label: string }

export function PollVoteForm({ pollSlug, options, counts, totalVotes, selectedOption, isSignedIn, twoFactorEnabled }: { pollSlug: string; options: PollOption[]; counts: Record<string, number>; totalVotes: number; selectedOption: string | null; isSignedIn: boolean; twoFactorEnabled: boolean }) {
  const router = useRouter()
  const [choice, setChoice] = useState('')
  const [message, setMessage] = useState('')
  const [votedOption, setVotedOption] = useState(selectedOption)
  const [pending, startTransition] = useTransition()

  function vote() {
    if (!choice || !isSignedIn || !twoFactorEnabled || votedOption) return
    startTransition(async () => {
      const result = await submitPollVote(pollSlug, choice)
      if (!result.ok) {
        setMessage(result.error)
        return
      }
      setVotedOption(choice)
      setMessage('Yanıtın kaydedildi. Katkın için teşekkürler.')
      router.refresh()
    })
  }

  return <div className="mt-5">
    {votedOption ? <div className="grid gap-3" aria-live="polite">{options.map((option) => {
      const count = counts[option.id] ?? 0
      const percent = totalVotes ? Math.round((count / totalVotes) * 100) : 0
      return <div key={option.id} className="rounded-xl border border-border p-3"><div className="flex items-center justify-between gap-3 text-sm"><span className="font-semibold text-card-foreground">{option.label}{votedOption === option.id ? ' · Senin seçimin' : ''}</span><span className="shrink-0 text-muted-foreground">{percent}% · {count}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-store-accent transition-all duration-700" style={{ width: `${percent}%` }} /></div></div>
    })}<p className="text-xs text-muted-foreground">{totalVotes.toLocaleString('tr-TR')} toplam oy</p></div> : <div role="group" aria-label="Anket yanıt seçenekleri" className="grid gap-2">{options.map((option) => <label key={option.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-3 text-sm transition ${choice === option.id ? 'border-store-accent bg-secondary text-foreground' : 'border-border text-card-foreground hover:border-foreground/40'}`}><input type="radio" name={`poll-${pollSlug}`} value={option.id} checked={choice === option.id} onChange={() => setChoice(option.id)} className="size-4 accent-store-accent" />{option.label}</label>)}{isSignedIn ? twoFactorEnabled ? <button type="button" onClick={vote} disabled={!choice || pending} className="mt-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">{pending ? 'Kaydediliyor…' : 'Oy ver'}</button> : <Link href="/two-factor/setup" className="mt-2 rounded-xl bg-primary px-4 py-3 text-center text-sm font-bold text-primary-foreground transition hover:opacity-90">Oy vermek için iki adımlı doğrulamayı etkinleştir</Link> : <Link href="/sign-in" className="mt-2 rounded-xl bg-primary px-4 py-3 text-center text-sm font-bold text-primary-foreground transition hover:opacity-90">Giriş yap ve oy ver</Link>}</div>}
    {message && <p role="status" className="mt-3 text-sm font-semibold text-store-accent">{message}</p>}
  </div>
}
