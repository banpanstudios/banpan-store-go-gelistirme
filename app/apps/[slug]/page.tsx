import Image from 'next/image'
import { db } from '@/lib/db'
import { appDownloadEvents, apps, crexPurchases, publishRequests } from '@/lib/db/schema'
import { and, eq, sql } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getReviews } from '@/app/actions/reviews'
import { AppReviews } from '@/components/app-reviews'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { AppCrexActions } from '@/components/app-crex-actions'
import { ArrowLeft, BadgeCheck, Check, ShieldCheck, Sparkles } from 'lucide-react'

export default async function AppDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const rows = await db.select({ app: apps, request: publishRequests }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(eq(apps.slug, slug))
  const row = rows[0]
  if (!row || row.app.status !== 'published') notFound()
  const details = (row.request?.answers ?? {}) as Record<string, string | number | boolean | null>
  const [reviews, downloadRows] = await Promise.all([
    getReviews(row.app.id),
    db.select({ count: sql<number>`count(*)::int` }).from(appDownloadEvents).where(eq(appDownloadEvents.appId, row.app.id)),
  ])
  const downloadCount = Number(downloadRows[0]?.count ?? 0)
  const session = await auth.api.getSession({ headers: await headers() })
  const isDeveloper = session?.user?.id === row.app.userId
  const paid = String(details.pricing ?? '') === 'Ücretli'
  const price = paid ? Number(details.crexPrice ?? 0) : 0
  const purchases = session?.user ? await db.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, session.user.id), eq(crexPurchases.appId, row.app.id))).limit(1) : []
  const isPurchased = purchases.length > 0
  const appFacts = [['Geliştirici', details.developerName], ['Telif hakkı', details.copyright], ['Yaş kitlesi', details.ageRating], ['Yasal şartlar', details.legalTerms], ['İzinler', details.permissions], ['Toplanan veriler', details.collectedData], ['Uygulama içi satın alma', details.inAppPurchases], ['Ülke / bölge', details.regions]]

  return <main className="min-h-screen bg-[#090b10] text-[#f4f4f5]"><header className="border-b border-white/10 bg-[#111217] px-5 py-4 sm:px-8"><div className="mx-auto flex max-w-7xl items-center justify-between"><Link href="/" className="font-black tracking-tight text-[#8ce1ff]">BANPAN <span className="font-medium text-white/60">Store Go</span></Link><Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-white/65 transition hover:text-white"><ArrowLeft aria-hidden="true" className="size-4" /> Mağazaya dön</Link></div></header>
    <section className="mx-auto max-w-7xl px-5 py-7 sm:px-8 sm:py-10"><div className="relative isolate overflow-hidden rounded-[2rem] border border-white/10 bg-gradient-to-br from-[#112746] via-[#1769e0] to-[#68c4ff] p-6 shadow-[0_28px_90px_-35px_rgba(25,125,255,.55)] sm:p-10 lg:p-14"><Image src="/images/game-promo-neon.png" alt="" fill sizes="100vw" className="-z-20 object-cover object-center opacity-25" /><div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#091426]/95 via-[#1355a3]/75 to-[#56bdff]/35" aria-hidden="true" /><div className="absolute -right-20 -top-24 -z-10 size-80 rounded-full border-[30px] border-white/10" aria-hidden="true" />
      <div className="relative flex min-h-[25rem] flex-col justify-between gap-10 sm:min-h-[29rem]"><div className="flex flex-wrap items-start gap-6 sm:gap-8"><div className="flex size-24 shrink-0 items-center justify-center rounded-[1.7rem] border border-white/20 bg-white/15 text-5xl font-black text-white shadow-2xl backdrop-blur sm:size-32 sm:text-6xl">{row.app.icon}</div><div className="min-w-0 flex-1 pt-1"><p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-cyan-100"><Sparkles aria-hidden="true" className="size-4" /> {row.app.category}</p><h1 className="mt-3 text-5xl font-black leading-[.95] tracking-[-.06em] text-white sm:text-6xl lg:text-7xl">{row.app.name}</h1><p className="mt-5 max-w-3xl text-base leading-7 text-white/80 sm:text-lg sm:leading-8">{row.app.description}</p><div className="mt-6 flex flex-wrap gap-2.5"><span className="rounded-full border border-white/15 bg-black/15 px-3.5 py-2 text-xs font-bold text-white">Sürüm {row.app.version}</span><span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/20 bg-emerald-300/15 px-3.5 py-2 text-xs font-bold text-emerald-50"><BadgeCheck aria-hidden="true" className="size-4" /> Yönetici onaylı</span><span className="rounded-full border border-white/15 bg-black/15 px-3.5 py-2 text-xs font-bold text-white">{paid ? `${price} Crex` : 'Ücretsiz'}</span><span className="rounded-full border border-white/15 bg-black/15 px-3.5 py-2 text-xs font-bold text-white">{downloadCount.toLocaleString('tr-TR')} indirme</span><span className="rounded-full border border-white/15 bg-black/15 px-3.5 py-2 text-xs font-bold text-white">{reviews.length.toLocaleString('tr-TR')} yorum</span></div></div></div>
        <div className="grid items-end gap-6 border-t border-white/15 pt-6 sm:grid-cols-[1fr_auto]"><div className="flex flex-wrap gap-5 text-xs font-semibold text-white/70"><span className="inline-flex items-center gap-2"><ShieldCheck aria-hidden="true" className="size-4 text-cyan-100" /> Güvenlik ve içerik incelemesi</span><span className="inline-flex items-center gap-2"><Check aria-hidden="true" className="size-4 text-emerald-200" /> Mağaza yayını aktif</span></div><AppCrexActions appId={row.app.id} packageAvailable={Boolean(row.app.packageUrl)} price={price} purchased={isPurchased} isOwner={isDeveloper} isSignedIn={Boolean(session?.user)} /></div>
      </div></div>
      <div className="mt-6 grid gap-5 lg:grid-cols-[1.35fr_.75fr]"><article className="rounded-[1.7rem] border border-white/10 bg-[#14151a] p-6 sm:p-8"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Uygulama rehberi</p><h2 className="mt-2 text-2xl font-black text-white sm:text-3xl">{String(details.highlights ?? 'Uygulama hakkında')}</h2><p className="mt-4 leading-7 text-zinc-300">{row.app.description}</p><div className="mt-7 grid gap-3 sm:grid-cols-2">{appFacts.map(([label, value]) => <div key={String(label)} className="rounded-2xl border border-white/5 bg-[#0b0c10] p-4 transition hover:border-cyan-100/20"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-zinc-500">{String(label)}</p><p className="mt-2 text-sm font-semibold leading-6 text-zinc-200">{String(value || 'Belirtilmedi')}</p></div>)}</div></article>
        <aside className="relative isolate overflow-hidden rounded-[1.7rem] border border-white/10 bg-gradient-to-br from-[#18233a] to-[#14151a] p-6 sm:p-8"><div className="absolute -right-10 -top-10 -z-10 size-48 rounded-full bg-blue-500/10 blur-3xl" aria-hidden="true" /><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Güvenli yayın</p><h2 className="mt-2 text-2xl font-black text-white">Şeffaf bilgi. Güvenli keşif.</h2><p className="mt-4 text-sm leading-7 text-zinc-400">Bu uygulama mağazada yayımlanmadan önce BANPAN yönetici incelemesinden geçmiştir.</p>{details.policyUrl && <a href={String(details.policyUrl)} target="_blank" rel="noreferrer" className="mt-5 inline-flex text-sm font-bold text-[#8ce1ff] underline underline-offset-4">Gizlilik politikasını aç</a>}<div className="mt-8 rounded-2xl border border-white/10 bg-black/15 p-4"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-zinc-500">Yayın durumu</p><p className="mt-2 inline-flex items-center gap-2 font-bold text-emerald-300"><span className="size-2 rounded-full bg-emerald-400" /> Mağazada yayında</p></div></aside>
      </div><div className="mt-8 rounded-[1.7rem] border border-white/10 bg-[#14151a] p-6 sm:p-8"><AppReviews appId={row.app.id} slug={row.app.slug} reviews={reviews} isDeveloper={isDeveloper} /></div>
    </section>
  </main>
}
