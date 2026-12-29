import { DeveloperShell } from '@/components/developer-shell'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { updateDeveloperPreferences, updateDeveloperProfile } from '@/app/actions/settings'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { developerProfiles, userSettings } from '@/lib/db/schema'
import { DeveloperAccessKey } from '@/components/developer-access-key'
import { DeveloperSigningKey } from '@/components/developer-signing-key'
import { DeveloperIdentityPanel } from '@/components/developer-identity-panel'
import { getDeveloperSecurityOverview } from '@/lib/security/developer-registry'
import { getStoreHomeHref } from '@/lib/portal-links'

export default async function DeveloperSettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/developer/login')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')

  const [profiles, settingsRows, securityOverview] = await Promise.all([
    db.select().from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1),
    db.select().from(userSettings).where(eq(userSettings.userId, session.user.id)).limit(1),
    getDeveloperSecurityOverview(session.user.id),
  ])
  const profile = profiles[0]
  const settings = settingsRows[0]
  const storeHomeHref = await getStoreHomeHref()

  return (
    <DeveloperShell email={session.user.email} storeHomeHref={storeHomeHref} title="Geliştirici ayarları" description="Yayıncı profilini, imza anahtarını ve hesap tercihlerini yönet.">
      <section className="dev-card max-w-3xl">
        <h2>Yayıncı profili</h2>
        <p className="dev-sub">Bu bilgiler mağazadaki yayıncı profilinde görünür.</p>
        <form action={updateDeveloperProfile} className="mt-5 grid gap-4">
          <label className="dev-field">Geliştirici adı<input name="displayName" required minLength={2} maxLength={80} defaultValue={profile?.displayName ?? session.user.name} /></label>
          <label className="dev-field">Kısa tanıtım<textarea name="bio" maxLength={500} defaultValue={profile?.bio ?? ''} /></label>
          <label className="dev-field">Web sitesi (HTTPS)<input name="website" type="url" defaultValue={profile?.website ?? ''} placeholder="https://ornek.com" /></label>
          <button className="dev-btn w-fit">Profili kaydet</button>
        </form>
      </section>
      <DeveloperAccessKey prefix={profile?.accessKeyPrefix ?? null} active={profile?.accessKeyActive ?? false} createdAt={profile?.accessKeyCreatedAt ? profile.accessKeyCreatedAt.toLocaleDateString('tr-TR') : null} />
      <div className="dev-light max-w-3xl"><DeveloperSigningKey initialPublicKey={profile?.signingPublicKey ?? null} /></div>
      <div className="dev-light max-w-3xl"><DeveloperIdentityPanel identity={securityOverview.identity} keys={securityOverview.keys} publisher={securityOverview.publisher} /></div>
      <section className="dev-card max-w-3xl">
        <h2>Hesap tercihleri</h2>
        <p className="dev-sub">Güvenlik bildirimlerini ve hesap korumasını yönet.</p>
        <form action={updateDeveloperPreferences} className="mt-5 grid gap-5">
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="notificationsEnabled" defaultChecked={settings?.notificationsEnabled ?? true} className="mt-1 size-4 accent-[#0067c0]" /><span><b className="block">Bildirimler</b><span className="text-[#566175]">Mağaza ve hesap güncellemelerini al.</span></span></label>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="defenderEnabled" defaultChecked={settings?.defenderEnabled ?? true} className="mt-1 size-4 accent-[#0067c0]" /><span><b className="block">BANPAN Defender</b><span className="text-[#566175]">Hesap koruma özelliklerini etkin tut.</span></span></label>
          <div className="dev-notice font-normal"><p className="font-bold">Giriş doğrulaması</p><p className="mt-1 leading-6">Yönetici alanındaki gelişmiş CAPTCHA ve giriş koruması sunucu tarafında çalışır; bu ayar geliştirici hesabı CAPTCHA'sını değiştirmez.</p></div>
          <button className="dev-btn w-fit">Tercihleri kaydet</button>
        </form>
      </section>
      <p className="text-sm text-[#566175]">Hesap e-postası: <span className="font-semibold text-[#12161d]">{session.user.email}</span></p>
    </DeveloperShell>
  )
}
