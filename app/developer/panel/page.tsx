import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, developerProfiles } from '@/lib/db/schema'
import { updateDeveloperProfile } from '@/app/actions/settings'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { isAccountRestricted } from '@/lib/account-access'

export default async function DeveloperPanelPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/developer/login')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup?next=%2Fdeveloper%2Fpanel')
  const [developerApps, profiles] = await Promise.all([
    db.select({ id: apps.id, name: apps.name, version: apps.version, status: apps.status }).from(apps).where(eq(apps.userId, session.user.id)),
    db.select().from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1),
  ])
  const profile = profiles[0]

  return (
    <main className="min-h-screen bg-[#f6f8f3] px-5 py-8 text-[#1d281d] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dce8d7] pb-6">
          <div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#547447]">BANPAN geliştirici merkezi</p><h1 className="mt-2 text-3xl font-black tracking-[-0.04em]">Geliştirici paneli</h1></div>
          <div className="flex items-center gap-3"><span className="text-sm text-[#667263]">{session.user.email}</span><Link href="/" className="rounded-xl bg-[#1d281d] px-4 py-2.5 text-sm font-bold text-white">Kullanıcı paneli</Link></div>
        </header>
        <section className="mt-8 rounded-[2rem] border border-[#dce8d7] bg-white p-7 sm:p-9"><div><h2 className="text-2xl font-bold">Geliştirici profili</h2><p className="mt-2 text-sm text-[#667263]">Mağazada yayıncı adını, tanıtımını ve web siteni göstermek için profilini düzenle.</p></div><form action={updateDeveloperProfile} className="mt-6 grid gap-4"><label className="grid gap-2 text-sm font-semibold">Geliştirici adı<input name="displayName" required minLength={2} maxLength={80} defaultValue={profile?.displayName ?? session.user.name} className="h-11 rounded-xl border border-[#dce8d7] px-3 font-normal" /></label><label className="grid gap-2 text-sm font-semibold">Kısa tanıtım<textarea name="bio" maxLength={500} defaultValue={profile?.bio ?? ''} className="min-h-24 rounded-xl border border-[#dce8d7] px-3 py-2 font-normal" /></label><label className="grid gap-2 text-sm font-semibold">Web sitesi (HTTPS)<input name="website" type="url" defaultValue={profile?.website ?? ''} placeholder="https://ornek.com" className="h-11 rounded-xl border border-[#dce8d7] px-3 font-normal" /></label><button className="w-fit rounded-xl bg-[#1d281d] px-5 py-3 text-sm font-bold text-white">Geliştirici profilini kaydet</button></form></section>
        {session.user.emailVerified && <div role="status" className="mt-6 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm font-semibold text-sky-900">Yönetici ayarları güncellendi: Hesabınız doğrulandı. Profilinizde mavi doğrulanmış rozeti gösteriliyor.</div>}<section className="mt-8 grid gap-5 md:grid-cols-3"><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Hesap durumu</p><p className="mt-3 text-2xl font-black text-[#547447]">Aktif</p></div><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Başvuru planı</p><p className="mt-3 text-2xl font-black">Değerlendirmede</p></div><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Sonraki adım</p><p className="mt-3 text-2xl font-black">Uygulama ekle</p></div></section>
        <section className="mt-8 rounded-[2rem] border border-[#dce8d7] bg-white p-7 sm:p-9"><div className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="text-2xl font-bold">Geliştirici hesabın</h2><p className="mt-2 text-sm text-[#667263]">{session.user.emailVerified ? 'Doğrulanmış hesap' : 'E-posta doğrulaması bekleniyor'} · {developerApps.length} uygulama</p></div><Link href="/publish" className="rounded-xl bg-[#6b8f5b] px-4 py-2.5 text-sm font-bold text-white">Yeni uygulama ekle</Link></div><div className="mt-6 grid gap-3 sm:grid-cols-3"><div className="rounded-xl bg-[#f6f8f3] p-4"><p className="text-xs text-[#667263]">Toplam uygulama</p><p className="mt-2 text-2xl font-black">{developerApps.length}</p></div><div className="rounded-xl bg-[#f6f8f3] p-4"><p className="text-xs text-[#667263]">İncelemede</p><p className="mt-2 text-2xl font-black">{developerApps.filter((app) => app.status === 'pending_review').length}</p></div><div className="rounded-xl bg-[#f6f8f3] p-4"><p className="text-xs text-[#667263]">Yayında</p><p className="mt-2 text-2xl font-black">{developerApps.filter((app) => app.status === 'published').length}</p></div></div>{developerApps.length > 0 && <ul className="mt-5 grid gap-2">{developerApps.map((app) => <li key={app.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dce8d7] px-4 py-3"><span><b className="block">{app.name}</b><small className="text-[#667263]">Sürüm {app.version}</small></span><span className="rounded-full bg-white px-3 py-1 text-xs font-bold ring-1 ring-[#dce8d7]">{app.status === 'pending_review' ? 'İncelemede' : app.status === 'published' ? 'Yayında' : app.status === 'rejected' ? 'Reddedildi' : 'Taslak'}</span></li>)}</ul>}<p className="mt-6 text-sm text-[#667263]">Profil adını ve güvenlik tercihlerini kullanıcı panelindeki “Profil ve ayarlar” bölümünden güncelleyebilirsin.</p><Link href="/" className="mt-3 inline-block text-sm font-bold text-[#547447] hover:underline">Hesap ayarlarını aç →</Link></section>
        <section className="mt-8 rounded-[2rem] border border-[#dce8d7] bg-white p-7 sm:p-9"><h2 className="text-2xl font-bold">Geliştirici araçların</h2><p className="mt-2 max-w-2xl leading-7 text-[#667263]">Başvurunda kullandığın hesapla giriş yaptın. Uygulama bilgilerini hazırladığında kullanıcı panelindeki yayıncı merkezinden paketini yükleyebilirsin.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/" className="rounded-xl bg-[#6b8f5b] px-5 py-3 text-sm font-bold text-white">Uygulamalarımı yönet</Link><Link href="/developer" className="rounded-xl border border-[#cbdcc5] px-5 py-3 text-sm font-bold text-[#547447]">Başvuru bilgilerini gör</Link></div></section>
      </div>
    </main>
  )
}
