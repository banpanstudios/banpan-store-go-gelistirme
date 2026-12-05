import type { Metadata } from 'next'
import Link from 'next/link'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { cms } from '@/lib/cms'
import { db } from '@/lib/db'
import { storePollResponses } from '@/lib/db/schema'
import { PollVoteForm } from '@/components/poll-vote-form'
import { Content } from 'v0-cms/react'

export const metadata: Metadata = { title: 'Topluluk ve etkinlikler | BANPAN Store Go', description: 'BANPAN Store Go topluluk etkinliklerini keşfet ve mağaza anketlerine katıl.' }

function formatCommunityDate(value?: string) {
  if (!value) return 'Tarih henüz belirlenmedi'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(date)
}

export default async function CommunityPage() {
  const [events, polls, session] = await Promise.all([
    cms.getEntries('events'),
    cms.getEntries('polls'),
    auth.api.getSession({ headers: await headers() }),
  ])
  const publishedEvents = events.filter((entry) => entry.data.status === 'published').sort((a, b) => (b.data.date ?? '').localeCompare(a.data.date ?? ''))
  const publishedPolls = polls.filter((entry) => entry.data.status === 'published').sort((a, b) => (b.data.date ?? '').localeCompare(a.data.date ?? ''))
  const pollSlugs = publishedPolls.map((poll) => poll.slug)
  const [responses, myVotes] = pollSlugs.length ? await Promise.all([
    db.select({ pollSlug: storePollResponses.pollSlug, optionId: storePollResponses.optionId, count: sql<number>`count(*)::int` }).from(storePollResponses).where(inArray(storePollResponses.pollSlug, pollSlugs)).groupBy(storePollResponses.pollSlug, storePollResponses.optionId),
    session?.user ? db.select({ pollSlug: storePollResponses.pollSlug, optionId: storePollResponses.optionId }).from(storePollResponses).where(and(eq(storePollResponses.userId, session.user.id), inArray(storePollResponses.pollSlug, pollSlugs))) : Promise.resolve([]),
  ]) : [[], []]

  return <main className="min-h-screen bg-background text-foreground"><header className="border-b border-border bg-card"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-4"><Link href="/" className="font-black tracking-tight">BANPAN <span className="font-medium text-muted-foreground">Store Go</span></Link><nav aria-label="Topluluk gezinmesi" className="flex flex-wrap gap-2 text-sm font-semibold"><Link href="/" className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted">Mağaza</Link><Link href="/apps" className="rounded-lg px-3 py-2 text-muted-foreground hover:bg-muted">Uygulamalar</Link><Link href="/community" aria-current="page" className="rounded-lg bg-secondary px-3 py-2 text-store-accent">Topluluk</Link></nav></div></header>
    <section className="mx-auto max-w-6xl px-5 py-10 sm:py-14"><p className="text-sm font-bold uppercase tracking-[.15em] text-store-accent">Mağaza topluluğu</p><h1 className="mt-3 text-balance text-4xl font-black tracking-tight sm:text-5xl">Birlikte keşfet, birlikte şekillendir.</h1><p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Etkinliklere katıl, mağazanın geleceği hakkındaki anketlerde oyunu paylaş.</p>
      <section aria-labelledby="events-title" className="mt-12"><div className="flex items-end justify-between gap-4"><div><p className="text-sm font-bold text-store-accent">Takvim</p><h2 id="events-title" className="mt-1 text-2xl font-black">Mağaza etkinlikleri</h2></div><span className="text-sm text-muted-foreground">{publishedEvents.length} etkinlik</span></div>{publishedEvents.length ? <div className="mt-5 grid gap-4 md:grid-cols-2">{publishedEvents.map((event) => <article key={event.slug} className="rounded-2xl border border-border bg-card p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"><p className="text-sm font-bold text-store-accent">{formatCommunityDate(event.data.date)}{event.data.startTime ? ` · ${new Intl.DateTimeFormat('tr-TR', { timeStyle: 'short' }).format(new Date(event.data.startTime))}` : ''}</p><h3 className="mt-3 text-xl font-black">{event.title}</h3><p className="mt-2 leading-6 text-muted-foreground">{event.data.description || 'Etkinlik ayrıntıları yakında paylaşılacak.'}</p>{event.data.location && <p className="mt-4 text-sm font-semibold text-card-foreground">{event.data.location}</p>}<Content markdown={event.body} className="prose prose-sm mt-4 max-w-none text-muted-foreground" /></article>)}</div> : <p className="mt-5 rounded-2xl border border-dashed border-border bg-card p-8 text-muted-foreground">Yeni etkinlikler burada duyurulacak.</p>}</section>
      <section aria-labelledby="polls-title" className="mt-14"><div className="flex items-end justify-between gap-4"><div><p className="text-sm font-bold text-store-accent">Senin fikrin önemli</p><h2 id="polls-title" className="mt-1 text-2xl font-black">Topluluk anketleri</h2></div><span className="text-sm text-muted-foreground">{publishedPolls.length} anket</span></div>{publishedPolls.length ? <div className="mt-5 grid gap-4 md:grid-cols-2">{publishedPolls.map((poll) => {
        const pollResponses = responses.filter((response) => response.pollSlug === poll.slug)
        const counts = Object.fromEntries(pollResponses.map((response) => [response.optionId, Number(response.count)]))
        const totalVotes = pollResponses.reduce((total, response) => total + Number(response.count), 0)
        const myVote = myVotes.find((vote) => vote.pollSlug === poll.slug)?.optionId ?? null
        return <article key={poll.slug} className="rounded-2xl border border-border bg-card p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-store-accent">{formatCommunityDate(poll.data.date)}</p><h3 className="mt-2 text-xl font-black">{poll.title}</h3><p className="mt-2 text-sm leading-6 text-muted-foreground">{poll.data.question}</p><PollVoteForm pollSlug={poll.slug} options={poll.data.options} counts={counts} totalVotes={totalVotes} selectedOption={myVote} isSignedIn={Boolean(session?.user)} twoFactorEnabled={Boolean(session?.user?.twoFactorEnabled)} /></article>
      })}</div> : <p className="mt-5 rounded-2xl border border-dashed border-border bg-card p-8 text-muted-foreground">Açık anket bulunmuyor.</p>}</section>
    </section>
  </main>
}
