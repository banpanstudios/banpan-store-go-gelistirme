import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, apps, developerProfiles } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { desc, eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'
import { DeveloperShell } from '@/components/developer-shell'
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
    db.select({ signingPublicKey: developerProfiles.signingPublicKey, accessKeyActive: developerProfiles.accessKeyActive }).from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1),
  ])
  const allowSubmissions = settingsRows[0]?.allowAppSubmissions !== false
  const hasSigningKey = Boolean(profileRows[0]?.signingPublicKey)
  const hasAccessKey = Boolean(profileRows[0]?.accessKeyActive)
  const { appId } = await searchParams
  const storeHomeHref = await getStoreHomeHref()

  return (
    <DeveloperShell email={session.user.email} storeHomeHref={storeHomeHref} title="Paket yükle" description="Uygulama bilgilerini ekle, paketini yükle ve inceleme için başvurunu gönder.">
      <PublishWorkspace apps={ownedApps} initialAppId={appId ?? ''} verified={Boolean(session.user.emailVerified)} userId={session.user.id} allowSubmissions={allowSubmissions} hasSigningKey={hasSigningKey} hasAccessKey={hasAccessKey} storeHomeHref={storeHomeHref} />
    </DeveloperShell>
  )
}
