import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { updateDeveloperPreferences, updateDeveloperProfile } from '@/app/actions/settings'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { developerProfiles, userSettings } from '@/lib/db/schema'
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
    <main className="developer-panel developer-settings-page min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <div className="flex flex-wrap gap-4"><Link href="/developer/panel" className="text-sm font-semibold text-[#547447] hover:text-[#1d281d]">← Geliştirici hesap merkezi</Link><Link href="/publish" className="text-sm font-semibold text-[#547447] hover:text-[#1d281d]">Paket yükle</Link><Link href={storeHomeHref} className="text-sm font-semibold text-[#547447] hover:text-[#1d281d]">Mağaza ana sayfası</Link><Link href="/help" className="text-sm font-semibold text-[#547447] hover:text-[#1d281d]">Yardım merkezi</Link></div>
        <header className="mt-7 border-b border-[#dce8d7] pb-6">
          <p className="text-sm font-bold uppercase tracking-[.14em] text-[#547447]">BANPAN geliştirici merkezi</p>
          <h1 className="mt-2 text-3xl font-black tracking-[-.04em]">Geliştirici ayarları</h1>
          <p className="mt-2 text-sm leading-6 text-[#667263]">Halka nasıl gözükmek istiyorsanız öyle doldurun. Merak etmeyin daha fazla şey ekleyeceğiz :)</p>
        </header>

        <section className="mt-7 rounded-[2rem] border border-[#dce8d7] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">Yayıncı profili</h2>
          <p className="mt-1 text-sm text-[#667263]">Bu bilgiler mağazadaki yayıncı profilinde görünür.</p>
          <form action={updateDeveloperProfile} className="mt-5 grid gap-4">
            <label className="grid gap-2 text-sm font-semibold">Geliştirici adı<input name="displayName" required minLength={2} maxLength={80} defaultValue={profile?.displayName ?? session.user.name} className="h-11 rounded-xl border border-[#dce8d7] px-3 font-normal" /></label>
            <label className="grid gap-2 text-sm font-semibold">Kısa tanıtım<textarea name="bio" maxLength={500} defaultValue={profile?.bio ?? ''} className="min-h-24 rounded-xl border border-[#dce8d7] px-3 py-2 font-normal" /></label>
            <label className="grid gap-2 text-sm font-semibold">Web sitesi (HTTPS)<input name="website" type="url" defaultValue={profile?.website ?? ''} placeholder="https://ornek.com" className="h-11 rounded-xl border border-[#dce8d7] px-3 font-normal" /></label>
            <button className="w-fit rounded-xl bg-[#1d281d] px-5 py-3 text-sm font-bold text-white">Profili kaydet</button>
          </form>
        </section>

        <DeveloperSigningKey initialPublicKey={profile?.signingPublicKey ?? null} />

        <DeveloperIdentityPanel identity={securityOverview.identity} keys={securityOverview.keys} publisher={securityOverview.publisher} />

        <section className="mt-5 rounded-[2rem] border border-[#dce8d7] bg-white p-6 sm:p-8">
          <h2 className="text-xl font-bold">Hesap tercihleri</h2>
          <p className="mt-1 text-sm text-[#667263]">Güvenlik bildirimlerini ve hesap korumasını yönet.</p>
          <form action={updateDeveloperPreferences} className="mt-5 grid gap-5">
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="notificationsEnabled" defaultChecked={settings?.notificationsEnabled ?? true} className="mt-1 size-4 accent-[#547447]" /><span><b className="block">Bildirimler</b><span className="text-[#667263]">Mağaza ve hesap güncellemelerini al.</span></span></label>
            <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="defenderEnabled" defaultChecked={settings?.defenderEnabled ?? true} className="mt-1 size-4 accent-[#547447]" /><span><b className="block">BANPAN Defender</b><span className="text-[#667263]">Hesap koruma özelliklerini etkin tut.</span></span></label>
            <div className="rounded-xl bg-[#f6f8f3] p-4 text-sm"><p className="font-bold">Giriş doğrulaması</p><p className="mt-1 leading-6 text-[#667263]">Yönetici alanındaki gelişmiş CAPTCHA ve giriş koruması sunucu tarafında çalışır; bu ayar geliştirici hesabı CAPTCHA'sını değiştirmez.</p></div>
            <button className="w-fit rounded-xl bg-[#1d281d] px-5 py-3 text-sm font-bold text-white">Tercihleri kaydet</button>
          </form>
        </section>
        <p className="mt-5 text-sm text-[#667263]">Hesap e-postası: <span className="font-semibold text-[#1d281d]">{session.user.email}</span></p>
      </div>
    </main>
  )
}
