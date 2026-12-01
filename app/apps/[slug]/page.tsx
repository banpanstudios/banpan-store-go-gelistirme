import { db } from '@/lib/db'
import { apps, crexPurchases, publishRequests } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getReviews } from '@/app/actions/reviews'
import { AppReviews } from '@/components/app-reviews'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { AppCrexActions } from '@/components/app-crex-actions'

export default async function AppDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const rows = await db.select({ app: apps, request: publishRequests }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).where(eq(apps.slug, slug))
  const row = rows[0]
  if (!row || row.app.status !== 'published') notFound()
  const details = (row.request?.answers ?? {}) as Record<string, string | number | boolean | null>
  const reviews = await getReviews(row.app.id)
  const session = await auth.api.getSession({ headers: await headers() })
  const isDeveloper = session?.user?.id === row.app.userId
  const paid = String(details.pricing ?? '') === 'Ücretli'
  const price = paid ? Number(details.crexPrice ?? 0) : 0
  const purchases = session?.user ? await db.select({ id: crexPurchases.id }).from(crexPurchases).where(and(eq(crexPurchases.userId, session.user.id), eq(crexPurchases.appId, row.app.id))).limit(1) : []
  const isPurchased = purchases.length > 0
  return <main className="min-h-screen bg-[#f7f9fc] text-[#172033]"><header className="border-b border-[#e1e6ee] bg-white px-6 py-5"><div className="mx-auto flex max-w-5xl items-center justify-between"><Link href="/" className="font-bold text-[#1769e0]">BANPAN Store Go</Link><Link href="/" className="text-sm font-semibold text-[#607087]">Mağazaya dön</Link></div></header><section className="mx-auto max-w-5xl px-6 py-12"><div className="rounded-[2rem] bg-gradient-to-br from-[#112746] via-[#1769e0] to-[#68c4ff] p-8 text-white shadow-xl sm:p-12"><div className="flex flex-wrap items-start gap-6"><div className="flex size-24 items-center justify-center rounded-3xl bg-white/15 text-5xl font-black backdrop-blur">{row.app.icon}</div><div className="min-w-0 flex-1"><p className="text-sm font-semibold uppercase tracking-[.16em] text-white/70">{row.app.category}</p><h1 className="mt-2 text-4xl font-black tracking-[-.05em] sm:text-6xl">{row.app.name}</h1><p className="mt-4 max-w-2xl text-lg leading-8 text-white/80">{row.app.description}</p><div className="mt-6 flex flex-wrap gap-3"><span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">v{row.app.version}</span><span className="rounded-full bg-emerald-400/20 px-3 py-1.5 text-sm font-bold">Yönetici onaylı</span><span className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-bold">{paid ? `${price} Crex` : 'Ücretsiz'}</span></div></div></div><AppCrexActions appId={row.app.id} packageAvailable={Boolean(row.app.packageUrl)} price={price} purchased={isPurchased} isOwner={isDeveloper} isSignedIn={Boolean(session?.user)} /></div><div className="mt-8 grid gap-5 lg:grid-cols-[1.4fr_.8fr]"><article className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-[#e5e9f0]"><h2 className="text-2xl font-black">Uygulama hakkında</h2><p className="mt-4 leading-8 text-[#607087]">{row.app.description}</p><div className="mt-8 grid gap-4 sm:grid-cols-2">{[['Geliştirici', details.developerName], ['Telif hakkı', details.copyright], ['Yaş kitlesi', details.ageRating], ['Yasal şartlar', details.legalTerms], ['İzinler', details.permissions], ['Toplanan veriler', details.collectedData], ['Uygulama içi satın alma', details.inAppPurchases], ['Ülke / bölge', details.regions]].map(([label, value]) => <div key={String(label)} className="rounded-2xl bg-[#f7f9fc] p-4"><p className="text-xs font-bold uppercase tracking-[.12em] text-[#8a96a8]">{String(label)}</p><p className="mt-2 text-sm font-semibold text-[#344258]">{String(value || 'Belirtilmedi')}</p></div>)}</div></article><aside className="rounded-3xl bg-white p-7 shadow-sm ring-1 ring-[#e5e9f0]"><h2 className="text-xl font-black">Politikalar</h2><p className="mt-3 text-sm leading-6 text-[#607087]">Bu uygulama yayınlanmadan önce BANPAN yönetici incelemesinden geçmiştir.</p>{details.policyUrl && <a href={String(details.policyUrl)} target="_blank" rel="noreferrer" className="mt-5 block text-sm font-bold text-[#1769e0]">Gizlilik politikasını aç</a>}<div className="mt-8 border-t border-[#edf0f4] pt-5"><p className="text-xs font-bold uppercase tracking-[.12em] text-[#8a96a8]">Yayın durumu</p><p className="mt-2 font-bold text-emerald-700">Mağazada yayınlandı</p></div></aside></div><AppReviews appId={row.app.id} slug={row.app.slug} reviews={reviews} isDeveloper={isDeveloper} /></section></main>
}
