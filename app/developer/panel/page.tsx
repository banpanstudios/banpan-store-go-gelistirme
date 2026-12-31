import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, developerProfiles } from '@/lib/db/schema'
import { updateDeveloperProfile } from '@/app/actions/settings'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { DeveloperShell } from '@/components/developer-shell'
import { isAccountRestricted } from '@/lib/account-access'
import { getStoreHomeHref } from '@/lib/portal-links'

export default async function DeveloperPanelPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/developer/login')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup?next=%2Fdeveloper%2Fpanel')
  const [developerApps, profiles] = await Promise.all([
    db.select({ id: apps.id, name: apps.name, version: apps.version, status: apps.status, packageName: apps.packageName, packageFileName: apps.packageFileName, packageFormat: apps.packageFormat, packageFormatVerified: apps.packageFormatVerified, packageSignatureVerified: apps.packageSignatureVerified }).from(apps).where(eq(apps.userId, session.user.id)),
    db.select().from(developerProfiles).where(eq(developerProfiles.userId, session.user.id)).limit(1),
  ])
  const profile = profiles[0]
  const storeHomeHref = await getStoreHomeHref()

  const statusLabel = (status: string) => (status === 'pending_review' ? 'İncelemede' : status === 'published' ? 'Yayında' : status === 'rejected' ? 'Reddedildi' : status === 'approved_waiting' ? 'Yayın bekliyor' : status === 'scheduled' ? 'Zamanlandı' : 'Taslak')

  return (
    <DeveloperShell email={session.user.email} storeHomeHref={storeHomeHref} title="Genel bakış" description="Uygulamalarını, yayın durumunu ve geliştirici profilini tek yerden yönet.">
      {session.user.emailVerified && <div role="status" className="dev-notice">Hesabınızın doğrulanması için info@banpansoftware.com adresinden bilet numarası isteyin ya da WhatsApp ile iletişime geçin. Aramak isterseniz TR +90 numarasını arayabilirsiniz.</div>}
      <section className="dev-grid dev-grid-3" aria-label="Özet">
        <div className="dev-stat"><p>Hesap durumu</p><p>Aktif</p></div>
        <div className="dev-stat"><p>Başvuru planı</p><p>Değerlendirmede</p></div>
        <div className="dev-stat"><p>Sonraki adım</p><p>Uygulama ekle</p></div>
      </section>
      <section id="uygulamalar" className="dev-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2>Uygulamalarım</h2><p className="dev-sub">{session.user.emailVerified ? 'Doğrulanmış hesap' : 'E-posta doğrulaması bekleniyor'} · {developerApps.length} uygulama</p></div>
          <Link href="/publish" className="dev-btn">Yeni uygulama ekle</Link>
        </div>
        <div className="dev-grid dev-grid-3 mt-5">
          <div className="dev-stat"><p>Toplam uygulama</p><p>{developerApps.length}</p></div>
          <div className="dev-stat"><p>İncelemede</p><p>{developerApps.filter((app) => app.status === 'pending_review').length}</p></div>
          <div className="dev-stat"><p>Yayında</p><p>{developerApps.filter((app) => app.status === 'published').length}</p></div>
        </div>
        {developerApps.length > 0 && (
          <ul className="mt-5 grid gap-2">
            {developerApps.map((app) => (
              <li key={app.id} className="dev-row">
                <span>
                  <b className="block">{app.name}</b>
                  <small className="block text-[#566175]">Sürüm {app.version} · {app.packageName || 'Paket adı yok'} · {app.packageFileName || 'Dosya adı yok'}</small>
                  <small className="mt-1 block text-xs text-[#566175]">{app.packageFormatVerified ? `${app.packageFormat} başlığı doğrulandı` : app.packageFormat === 'invalid' ? 'Dosya başlığı doğrulanamadı' : 'Paket doğrulaması bekliyor'} · {app.packageSignatureVerified ? 'Geliştirici imzası doğrulandı' : 'İmza doğrulaması bekliyor'}</small>
                </span>
                <span className="dev-badge">{statusLabel(app.status)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="dev-card">
        <h2>Geliştirici profili</h2>
        <p className="dev-sub">Mağazada yayıncı adını, tanıtımını ve web siteni göstermek için profilini düzenle.</p>
        <form action={updateDeveloperProfile} className="mt-5 grid max-w-2xl gap-4">
          <label className="dev-field">Geliştirici adı<input name="displayName" required minLength={2} maxLength={80} defaultValue={profile?.displayName ?? session.user.name} /></label>
          <label className="dev-field">Kısa tanıtım<textarea name="bio" maxLength={500} defaultValue={profile?.bio ?? ''} /></label>
          <label className="dev-field">Web sitesi (HTTPS)<input name="website" type="url" defaultValue={profile?.website ?? ''} placeholder="https://ornek.com" /></label>
          <button className="dev-btn w-fit">Profili kaydet</button>
        </form>
      </section>
      <section id="analizler" className="dev-card">
        <h2>Geliştirici araçların</h2>
        <p className="dev-sub">Uygulama bilgilerini hazırladığında paketini yükleyebilir, reklam verebilir ve Crex hesabını yönetebilirsin.</p>
        <div className="mt-5 flex flex-wrap gap-3"><Link href="/publish" className="dev-btn">Paket yükle</Link><Link href="/developer/operations" className="dev-btn dev-btn-outline">Operasyon masası</Link><Link href="/developer/settings" className="dev-btn dev-btn-outline">Geliştirici ayarları</Link><Link href="/developer" className="dev-btn dev-btn-outline">Başvuru bilgilerini gör</Link></div>
      </section>
    </DeveloperShell>
  )
}
