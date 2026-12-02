import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { adminSettings, apps, crexLedger, developerProfiles, publishRequests, storeNotifications, user, userSettings } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { desc, eq, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { StoreDashboard } from '@/components/store-dashboard'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) return <main className="grid min-h-screen place-items-center bg-slate-950 p-6 text-white"><section className="max-w-lg rounded-3xl border border-white/10 bg-white/5 p-8"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-300">BANPAN Account Security</p><h1 className="mt-3 text-3xl font-black">Hesaba erişim kısıtlandı</h1><p className="mt-3 leading-7 text-slate-300">Bu hesap askıya alınmış veya kapatılmış. Hesap durumuyla ilgili yardım için BANPAN destek ekibiyle iletişime geç.</p><a href="mailto:support@banpansoftware.com" className="mt-6 inline-flex rounded-xl bg-blue-500 px-4 py-3 text-sm font-bold text-white">Destek ekibine yaz</a></section></main>
  const [settings, notifications, crexWallet, crexTransactions, crexSettings] = await Promise.all([
    db.select().from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1),
    db.select({ id: storeNotifications.id, kind: storeNotifications.kind, title: storeNotifications.title, body: storeNotifications.body, readAt: storeNotifications.readAt, createdAt: storeNotifications.createdAt }).from(storeNotifications).where(eq(storeNotifications.userId, session.user.id)).orderBy(desc(storeNotifications.createdAt)).limit(40),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ id: crexLedger.id, amount: crexLedger.amount, reason: crexLedger.reason, createdAt: crexLedger.createdAt }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)).orderBy(desc(crexLedger.createdAt)).limit(8),
    db.select({ downloadReward: adminSettings.downloadReward, purchaseReward: adminSettings.purchaseReward }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
  ])
  const ownedApps = await db.select({ id: apps.id, name: apps.name, category: apps.category, description: apps.description, status: apps.status, packageUrl: apps.packageUrl }).from(apps).where(eq(apps.userId, session.user.id)).orderBy(desc(apps.createdAt))
  const publishedRows = await db.select({ id: apps.id, slug: apps.slug, userId: apps.userId, name: apps.name, category: apps.category, description: apps.description, packageUrl: apps.packageUrl, version: apps.version, answers: publishRequests.answers, profileName: developerProfiles.displayName, profileBio: developerProfiles.bio, profileWebsite: developerProfiles.website, profileLogo: developerProfiles.logoUrl, developerVerified: user.emailVerified, developerBadge: user.badge }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId)).leftJoin(user, eq(user.id, apps.userId)).where(eq(apps.status, 'published')).orderBy(desc(apps.createdAt))
  const publishedApps = publishedRows.map((row) => ({ ...row, developerName: row.profileName ?? (typeof row.answers === 'object' && row.answers && 'developerName' in row.answers ? String(row.answers.developerName) : 'BANPAN Software'), developerLogo: row.profileLogo ?? (typeof row.answers === 'object' && row.answers && 'developerLogo' in row.answers ? String(row.answers.developerLogo) : ''), developerBio: row.profileBio ?? '', developerWebsite: row.profileWebsite, reason: typeof row.answers === 'object' && row.answers && 'reason' in row.answers ? String(row.answers.reason) : row.description, highlights: typeof row.answers === 'object' && row.answers && 'highlights' in row.answers ? String(row.answers.highlights) : '' }))
  return <StoreDashboard user={{ id: session.user.id, name: session.user.name, email: session.user.email }} apps={ownedApps} publishedApps={publishedApps} initialSettings={settings[0] ?? null} initialNotifications={notifications} crex={{ balance: Number(crexWallet[0]?.balance ?? 0), downloadReward: crexSettings[0]?.downloadReward ?? 2, purchaseReward: crexSettings[0]?.purchaseReward ?? 4, transactions: crexTransactions }} />
}
