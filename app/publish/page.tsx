import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, developerProfiles } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { desc, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { PublishWorkspace } from '@/components/publish-workspace'
import { isAccountRestricted } from '@/lib/account-access'
import { getStoreHomeHref } from '@/lib/portal-links'

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ appId?: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup?next=%2Fpublish')
  const [ownedApps, settingsRows, profileRows] = await Promise.all([
    db.select({ id: apps.id, name: apps.name, description: apps.description, status: apps.status, reviewStage: apps.reviewStage, reviewReason: apps.reviewReason, packageName: apps.packageName, packageFileName: apps.packageFileName, packageFormat: apps.packageFormat, packageFormatVerified: apps.packageFormatVerified, packageSignatureVerified: apps.packageSignatureVerified, packageFileType: apps.packageFileType, packageSecurityPassed: apps.packageSecurityPassed, packageSecurityReason: apps.packageSecurityReason, banpanSignatureVerified: apps.banpanSignatureVerified, authenticodeStatus: apps.authenticodeStatus }).from(apps).where(eq(apps.userId, session.user.id)).orderBy(desc(apps.createdAt)),
    db.select({ allowAppSubmissions: adminSettings.allowAppSubmissions }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
    db.select({ signingPublicKey: developerProfiles.signingPublicKey }).from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1),
  ])
  const allowSubmissions = settingsRows[0]?.allowAppSubmissions !== false
  const hasSigningKey = Boolean(profileRows[0]?.signingPublicKey)
  const { appId } = await searchParams
  const storeHomeHref = await getStoreHomeHref()

  return (
    <main className="min-h-screen bg-[#f5f8fc] text-[#172033]">
      <header className="border-b border-[#e5eaf1] bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <Link href={storeHomeHref} className="flex items-center gap-3 font-bold tracking-tight"><span className="flex size-10 items-center justify-center rounded-xl bg-[#1769e0] text-lg text-white">B</span><span>BANPAN <span className="font-normal text-[#718096]">Store Go</span></span></Link>
          <Link href={storeHomeHref} className="rounded-xl border border-[#dce3ed] px-4 py-2.5 text-sm font-semibold text-[#536178] hover:bg-[#f7f9fc]">Mağazaya dön</Link>
        </div>
      </header>
      <PublishWorkspace apps={ownedApps} initialAppId={appId ?? ''} verified={Boolean(session.user.emailVerified)} userId={session.user.id} allowSubmissions={allowSubmissions} hasSigningKey={hasSigningKey} storeHomeHref={storeHomeHref} />
    </main>
  )
}
