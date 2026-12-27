import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, crexLedger, storeAds, userContactDetails } from '@/lib/db/schema'
import { and, desc, eq, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AdCenter } from '@/components/ad-center'
import { CrexAccountEnrollment } from '@/components/crex-account-enrollment'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { getCrexAdHourRate } from '@/lib/crex-server'

export default async function AdvertisePage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')

  const [contactRows] = await Promise.all([
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
  ])
  const contactDetails = contactRows[0] ?? null
  if (!isCrexAccountComplete(contactDetails)) {
    return (
      <main className="min-h-screen bg-[#0c0e12] px-5 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <header>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · SPONSORLU REKLAM</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Reklam vermek için Crex hesabını etkinleştir.</h1>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Sponsorlu reklamlar Crex puanıyla ödenir. Telefon, ülke, şehir/bölge ve adres bölgesi bilgilerini tamamla.</p>
          </header>
          <CrexAccountEnrollment contactDetails={contactDetails} />
        </div>
      </main>
    )
  }

  const [ratePerHour, walletRows, adRows, publishedAppRows] = await Promise.all([
    getCrexAdHourRate(),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ id: storeAds.id, title: storeAds.title, tagline: storeAds.tagline, imageUrl: storeAds.imageUrl, targetUrl: storeAds.targetUrl, hours: storeAds.hours, ratePerHour: storeAds.ratePerHour, totalCost: storeAds.totalCost, status: storeAds.status, rejectionReason: storeAds.rejectionReason, startsAt: storeAds.startsAt, endsAt: storeAds.endsAt, createdAt: storeAds.createdAt }).from(storeAds).where(eq(storeAds.userId, session.user.id)).orderBy(desc(storeAds.createdAt)).limit(50),
    db.select({ name: apps.name, slug: apps.slug }).from(apps).where(and(eq(apps.userId, session.user.id), eq(apps.status, 'published'))).orderBy(desc(apps.createdAt)),
  ])

  return (
    <AdCenter
      user={{ id: session.user.id, name: session.user.name, email: session.user.email, verified: Boolean(session.user.emailVerified) }}
      ratePerHour={ratePerHour}
      balance={Number(walletRows[0]?.balance ?? 0)}
      publishedApps={publishedAppRows}
      ads={adRows.map((ad) => ({
        ...ad,
        startsAt: ad.startsAt ? ad.startsAt.toISOString() : null,
        endsAt: ad.endsAt ? ad.endsAt.toISOString() : null,
        createdAt: ad.createdAt.toISOString(),
      }))}
    />
  )
}
