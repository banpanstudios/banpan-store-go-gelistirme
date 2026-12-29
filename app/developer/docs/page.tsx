import Link from 'next/link'
import { DeveloperShell } from '@/components/developer-shell'
import { cms } from '@/lib/cms'
import { requireDeveloperSession } from '@/lib/developer-session'

const guides = [
  { title: 'Paket yükleme', body: 'Uygulama bilgilerini doldur, paketini yükle ve geliştirici imzasını ekle. Dosya başlığı ve imza otomatik doğrulanır.', href: '/publish', action: 'Paket yükle' },
  { title: 'İnceleme süreci', body: 'Paket güvenlik taramasından geçtikten sonra yönetici incelemesine girer. Durumu Uygulamalarım sayfasından takip edebilirsin.', href: '/developer/apps', action: 'Uygulamalarım' },
  { title: 'Reklam ve Crex', body: 'Sponsorlu reklamlar Crex puanıyla ödenir. Reklam vermeden önce Crex hesabını etkinleştirmen gerekir.', href: '/advertise', action: 'Reklam ver' },
  { title: 'Hesap güvenliği', body: 'Geliştirici hesabında iki adımlı doğrulama zorunludur. Authenticator kodu, desen veya geçiş anahtarı kullanabilirsin.', href: '/developer/settings', action: 'Geliştirici ayarları' },
]

export default async function DeveloperDocsPage() {
  const { user, storeHomeHref } = await requireDeveloperSession('/developer/docs')
  const entries = await cms.getEntries('help')
  const articles = entries
    .filter((entry) => entry.data.status === 'published' && ['yayınlama', 'yükleme-takibi', 'güvenlik-crex'].includes(entry.data.category))
    .slice(0, 8)

  return (
    <DeveloperShell email={user.email} storeHomeHref={storeHomeHref} title="Belgeler" description="Uygulama yayınlamak için gereken rehberler ve kaynaklar.">
      <section className="dev-grid sm:grid-cols-2" aria-label="Hızlı başlangıç">
        {guides.map((guide) => (
          <div key={guide.title} className="dev-card flex flex-col">
            <h2>{guide.title}</h2>
            <p className="dev-sub flex-1">{guide.body}</p>
            <div className="mt-4"><Link href={guide.href} className="dev-btn dev-btn-outline">{guide.action}</Link></div>
          </div>
        ))}
      </section>
      <section className="dev-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2>Yardım makaleleri</h2><p className="dev-sub">Yayınlama, yükleme takibi ve güvenlik konularındaki rehberler.</p></div>
          <Link href="/help" className="dev-btn dev-btn-outline">Tüm yardım merkezi</Link>
        </div>
        {articles.length === 0 ? (
          <p className="dev-sub mt-5">Henüz yayınlanmış makale yok.</p>
        ) : (
          <ul className="mt-5 grid gap-2">
            {articles.map((article) => (
              <li key={article.slug} className="dev-row">
                <span>
                  <b className="block">{article.title}</b>
                  {article.data.description && <small className="block text-[#566175]">{article.data.description}</small>}
                </span>
                <Link href={`/help/${article.slug}`} className="dev-btn dev-btn-outline">Oku</Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DeveloperShell>
  )
}
