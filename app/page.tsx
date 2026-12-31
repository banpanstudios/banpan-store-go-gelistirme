import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { adminSettings, appDownloadEvents, appReviews, apps, crexLedger, developerProfiles, publishRequests, storeAds, storeNotifications, user, userContactDetails, userSettings } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { and, desc, eq, gt, lte, sql } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { StoreDashboard } from '@/components/store-dashboard'
import { AccountAccessNotice } from '@/components/account-access-notice'
import { isCrexAccountComplete } from '@/lib/crex-account'

export default async function Page() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) {
    const [account] = await db.select({ isSuspended: user.isSuspended, isClosed: user.isClosed, banReason: user.banReason }).from(user).where(eq(user.id, session.user.id)).limit(1)
    return <AccountAccessNotice isClosed={Boolean(account?.isClosed)} reason={account?.banReason ?? null} />
  }
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup')
  const [settings, notifications, crexWallet, crexTransactions, crexSettings, contactDetails] = await Promise.all([
    db.select().from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1),
    db.select({ id: storeNotifications.id, kind: storeNotifications.kind, title: storeNotifications.title, body: storeNotifications.body, readAt: storeNotifications.readAt, createdAt: storeNotifications.createdAt }).from(storeNotifications).where(eq(storeNotifications.userId, session.user.id)).orderBy(desc(storeNotifications.createdAt)).limit(40),
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ id: crexLedger.id, amount: crexLedger.amount, reason: crexLedger.reason, createdAt: crexLedger.createdAt }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)).orderBy(desc(crexLedger.createdAt)).limit(8),
    db.select({ downloadReward: adminSettings.downloadReward, purchaseReward: adminSettings.purchaseReward, accountPurpose: adminSettings.accountPurpose, supportAddress: adminSettings.supportAddress, supportPhone: adminSettings.supportPhone, supportEmail: adminSettings.supportEmail, storeAnnouncement: adminSettings.storeAnnouncement, storeAccent: adminSettings.storeAccent, crexCardEnabled: adminSettings.crexCardEnabled, crexAdsEnabled: adminSettings.crexAdsEnabled, adHourPrice: adminSettings.adHourPrice, animationsEnabled: adminSettings.animationsEnabled, gameRotationMinutes: adminSettings.gameRotationMinutes }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
  ])
  const ownedApps = await db.select({ id: apps.id, name: apps.name, category: apps.category, description: apps.description, status: apps.status, reviewStage: apps.reviewStage, reviewReason: apps.reviewReason, packageUrl: apps.packageUrl }).from(apps).where(eq(apps.userId, session.user.id)).orderBy(desc(apps.createdAt))
  const publishedRows = await db.select({ id: apps.id, slug: apps.slug, userId: apps.userId, name: apps.name, category: apps.category, description: apps.description, packageUrl: apps.packageUrl, version: apps.version, answers: publishRequests.answers, profileName: developerProfiles.displayName, profileBio: developerProfiles.bio, profileWebsite: developerProfiles.website, profileLogo: developerProfiles.logoUrl, developerVerified: user.emailVerified, developerBadge: user.badge, downloadCount: sql<number>`(select count(*)::int from ${appDownloadEvents} where ${appDownloadEvents.appId} = ${apps.id})`, reviewCount: sql<number>`(select count(*)::int from ${appReviews} where ${appReviews.appId} = ${apps.id})`, rating: sql<number | null>`(select round(avg(${appReviews.rating})::numeric, 1)::float from ${appReviews} where ${appReviews.appId} = ${apps.id})` }).from(apps).leftJoin(publishRequests, eq(publishRequests.appId, apps.id)).leftJoin(developerProfiles, eq(developerProfiles.userId, apps.userId)).leftJoin(user, eq(user.id, apps.userId)).where(eq(apps.status, 'published')).orderBy(desc(apps.createdAt))
  const publishedApps = publishedRows.map((row) => ({ ...row, developerName: row.profileName ?? (typeof row.answers === 'object' && row.answers && 'developerName' in row.answers ? String(row.answers.developerName) : 'BANPAN Software'), developerLogo: row.profileLogo ?? (typeof row.answers === 'object' && row.answers && 'developerLogo' in row.answers ? String(row.answers.developerLogo) : ''), developerBio: row.profileBio ?? '', developerWebsite: row.profileWebsite, reason: typeof row.answers === 'object' && row.answers && 'reason' in row.answers ? String(row.answers.reason) : row.description, highlights: typeof row.answers === 'object' && row.answers && 'highlights' in row.answers ? String(row.answers.highlights) : '' }))
  const storeSettings = crexSettings[0] ?? { downloadReward: 2, purchaseReward: 4, accountPurpose: 'Hesaplar uygulama ve oyunları keşfetmek, Crex puanları kazanıp kullanmak ve güvenilir ürünler yayımlamak için açılır.', supportAddress: 'Türkiye', supportPhone: '', supportEmail: 'support@banpansoftware.com', storeAnnouncement: 'BANPAN Store Go - Türkiye Hesabı', storeAccent: '#58c8f4', crexCardEnabled: true, crexAdsEnabled: true, adHourPrice: 4, animationsEnabled: true, gameRotationMinutes: 5 }
  const now = new Date()
  const activeAdRows = await db.select({ id: storeAds.id, title: storeAds.title, tagline: storeAds.tagline, imageUrl: storeAds.imageUrl, targetUrl: storeAds.targetUrl, profileName: developerProfiles.displayName, profileLogo: developerProfiles.logoUrl, userName: user.name }).from(storeAds).leftJoin(developerProfiles, eq(developerProfiles.userId, storeAds.userId)).leftJoin(user, eq(user.id, storeAds.userId)).where(and(eq(storeAds.status, 'approved'), lte(storeAds.startsAt, now), gt(storeAds.endsAt, now))).orderBy(desc(storeAds.startsAt)).limit(6)
  const activeAds = activeAdRows.map((ad) => ({ id: ad.id, title: ad.title, tagline: ad.tagline, imageUrl: ad.imageUrl, href: ad.targetUrl, external: /^https?:\/\//i.test(ad.targetUrl), advertiserName: ad.profileName ?? ad.userName ?? 'BANPAN Store', advertiserLogo: ad.profileLogo ?? null }))
  const crexAccountReady = isCrexAccountComplete(contactDetails[0])
  return <StoreDashboard user={{ id: session.user.id, name: session.user.name, email: session.user.email, image: session.user.image ?? null, twoFactorEnabled: Boolean(session.user.twoFactorEnabled) }} apps={ownedApps} publishedApps={publishedApps} activeAds={activeAds} initialSettings={settings[0] ?? null} initialNotifications={notifications} initialContactDetails={contactDetails[0] ?? null} crexAccountReady={isCrexAccountComplete(contactDetails[0])} crex={{ balance: crexAccountReady ? Number(crexWallet[0]?.balance ?? 0) : 0, downloadReward: storeSettings.downloadReward, purchaseReward: storeSettings.purchaseReward, transactions: crexAccountReady ? crexTransactions : [] }} storeSettings={storeSettings} />
}
