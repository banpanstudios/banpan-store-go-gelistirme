type Operation = {
  label: string
  detail: string
  href: string
  count?: number
}

type AdminOperationsProps = {
  pendingApps: number
  pendingFonts: number
  pendingUpdates: number
  pendingAds: number
  managedApps: number
  restrictedAccounts: number
  totalAccounts: number
  submissionsEnabled: boolean
  verifiedDevelopersRequired: boolean
}

export function AdminOperations({
  pendingApps,
  pendingFonts,
  pendingUpdates,
  pendingAds,
  managedApps,
  restrictedAccounts,
  totalAccounts,
  submissionsEnabled,
  verifiedDevelopersRequired,
}: AdminOperationsProps) {
  const operations: Operation[] = [
    { label: 'Güvenlik merkezi', detail: 'Geliştirici doğrulama, Authenticode, sertifika', href: '#admin-security' },
    { label: 'Yayın başvuruları', detail: 'Uygulama inceleme kuyruğu', href: '#admin-review-queue', count: pendingApps },
    { label: 'Sponsorlu reklamlar', detail: 'Reklam inceleme kuyruğu', href: '#admin-ad-review', count: pendingAds },
    { label: 'Doğrudan uygulama yükle', detail: 'Yönetici olarak anında yayınla', href: '#admin-direct-upload' },
    { label: 'Uygulama kataloğu', detail: 'Yayınları gizle, durdur veya geri yükle', href: '#admin-catalog', count: managedApps },
    { label: 'Crex ürünleri', detail: 'Yazı tipi ve görsel başvuruları', href: '#admin-crex-queue', count: pendingFonts },
    { label: 'Mağaza sürümleri', detail: 'Sertifikasyon ve yayın durumu', href: '#admin-updates', count: pendingUpdates },
    { label: 'Hesap incelemeleri', detail: 'Askıdaki ve kapatılan hesaplar', href: '/admin/accounts', count: restrictedAccounts },
    { label: 'Hesap yönetimi', detail: 'Doğrulama, rozet ve durum işlemleri', href: '#admin-user-management', count: totalAccounts },
    { label: 'Duyuru ve mesajlar', detail: 'Mağaza gelen kutusuna bildirim gönder', href: '#admin-notices' },
    { label: 'Mağaza ayarları', detail: 'Başvuru kuralları, iletişim ve vitrin', href: '#admin-settings' },
  ]

  return (
    <section aria-labelledby="admin-operations-title" className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Mağaza çalışma alanı</p>
          <h2 id="admin-operations-title" className="mt-2 text-2xl font-black">Operasyonlar ve bekleyen işler</h2>
          <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">İnceleme, katalog, hesap ve mağaza sürümü işlemlerine doğrudan geç; sayaçlar şu anki yönetici verisini gösterir.</p>
        </div>
        <p className="rounded-full border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">Başvurular {submissionsEnabled ? 'açık' : 'duraklatıldı'} · {verifiedDevelopersRequired ? 'doğrulanmış geliştirici gerekli' : 'geliştirici doğrulaması isteğe bağlı'}</p>
      </header>

      <nav aria-label="Mağaza yönetim işlemleri" className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {operations.map((operation) => (
          <a key={operation.href} href={operation.href} className="group flex min-h-28 flex-col justify-between rounded-2xl border border-slate-200 bg-[#100e15] p-4 transition hover:border-violet-300 hover:bg-[#191621] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            <span className="flex items-start justify-between gap-3">
              <span className="font-bold">{operation.label}</span>
              {operation.count !== undefined && <span className="rounded-full bg-white px-2.5 py-1 font-mono text-xs font-bold text-slate-700" aria-label={`${operation.count} kayıt`}>{operation.count}</span>}
            </span>
            <span className="mt-3 text-xs leading-5 text-slate-600">{operation.detail}</span>
          </a>
        ))}
      </nav>

      <p className="mt-5 rounded-2xl border border-violet-200 bg-violet-50 p-4 text-sm leading-6 text-violet-950"><strong>Paket kabul kuralı:</strong> Her MSIX ve PWA ZIP paketinin kök dizininde <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">storego-verification.txt</code> bulunmalı; dosya içeriği <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs">175069</code> olmalı. Eksik veya farklı değerli paketler yükleme ya da sertifikasyon aşamasında geçersiz sayılır.</p>
    </section>
  )
}
