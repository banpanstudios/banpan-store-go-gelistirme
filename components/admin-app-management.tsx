import { updateAppLifecycle } from '@/app/actions/admin'

type ManagedApp = {
  id: string
  name: string
  slug: string
  userId: string
  userName: string | null
  userEmail: string | null
  status: string
  createdAt: Date
  category: string
  version: string
  source?: string
  storeHiddenUntil: Date | null
  answers: unknown
  packageName: string
  packageFileName: string
  packageFormat: string
  packageFormatVerified: boolean
  packageSignatureVerified: boolean
  packageSha256: string
  packageUrl: string | null
}

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
}

function LifecycleForm({ appId, action, children, className }: { appId: string; action: string; children: React.ReactNode; className?: string }) {
  return <form action={updateAppLifecycle} className={className}>
    <input type="hidden" name="appId" value={appId} />
    <input type="hidden" name="action" value={action} />
    {children}
    <SecurityPassword />
    <button className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-xs font-bold text-slate-800">Uygula</button>
  </form>
}

function getStatusLabel(status: string) {
  const labels: Record<string, string> = {
    published: 'Yayında',
    pending_review: 'İncelemede',
    rejected: 'Reddedildi',
    suspended: 'Askıya alındı',
    removed: 'Mağazadan kaldırıldı',
    draft: 'Taslak',
  }
  return labels[status] ?? status
}

function getPreviewUrl(answers: unknown) {
  if (!answers || typeof answers !== 'object' || !('previewUrl' in answers) || typeof answers.previewUrl !== 'string') return null
  try {
    const url = new URL(answers.previewUrl)
    return url.protocol === 'https:' && !url.username && !url.password ? url.toString() : null
  } catch {
    return null
  }
}

export function AdminAppManagement({ apps }: { apps: ManagedApp[] }) {
  return <section id="admin-catalog" className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
    <div><h2 className="text-xl font-black">Uygulama yaşam döngüsü</h2><p className="mt-1 text-sm text-slate-600">Yayını askıya al, belirli süre gizle veya mağazadan kaldır. Her değişiklik geliştiriciye bildirilir.</p></div>
    {apps.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">Yönetilecek uygulama yok.</p> : <div className="mt-5 grid gap-4">{apps.map((app) => {
      const previewUrl = getPreviewUrl(app.answers)
      const currentlyHidden = app.storeHiddenUntil ? app.storeHiddenUntil.getTime() > Date.now() : false
      return <article key={app.id} className="rounded-2xl border border-slate-200 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-extrabold">{app.name}</h3><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{getStatusLabel(app.status)}</span>{app.source === 'admin' && <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">Yönetici yüklemesi</span>}{currentlyHidden && <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800">Geçici gizli · {app.storeHiddenUntil?.toLocaleDateString('tr-TR')}</span>}</div><p className="mt-1 text-sm text-slate-500">{app.category} · v{app.version} · {app.source === 'admin' ? 'BANPAN Store ekibi' : `${app.userName ?? 'Geliştirici'} (${app.userEmail ?? app.userId})`}</p>{app.source === 'admin' ? <p className="mt-2 text-xs leading-5 text-slate-500">Paket: {app.packageName || 'Belirtilmemiş'} · {app.packageFileName || 'Paket dosyası yok'} · Doğrudan yönetici yüklemesi; geliştirici imza ve inceleme adımları atlandı.</p> : <><p className="mt-2 text-xs leading-5 text-slate-400">Paket: {app.packageName || 'Belirtilmemiş'} · {app.packageFileName || 'Dosya adı yok'} · {app.packageFormatVerified ? `${app.packageFormat} yapısı ve doğrulama dosyası doğrulandı` : app.packageFormat === 'invalid' ? 'Başlık doğrulanamadı' : 'Henüz doğrulanmadı'} · {app.packageSignatureVerified ? 'Ed25519 imzası doğrulandı' : 'Geliştirici imzası doğrulanmadı'}</p><p className="mt-1 text-xs text-slate-500">Başlık denetimi dosyayı çalıştırmaz; imza doğrulaması güvenlik incelemesinin yerini almaz.</p></>}</div>
          {previewUrl && app.status === 'published' && <a href={previewUrl} target="_blank" rel="noreferrer" className="rounded-xl border border-blue-200 px-3 py-2 text-xs font-bold text-blue-700">Önizlemeyi yeni sekmede aç</a>}
        </div>
        {previewUrl && app.status === 'published' && <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50"><div className="border-b border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600">Yalıtılmış web önizlemesi · web adresleri çalışır; MSIX ve PWA paketleri tarayıcıda çalıştırılmaz</div><iframe title={`${app.name} web önizlemesi`} src={previewUrl} sandbox="allow-scripts" referrerPolicy="no-referrer" loading="lazy" className="h-96 w-full bg-white" /></div>}
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
          {app.status === 'published' && <>
            {currentlyHidden ? <LifecycleForm appId={app.id} action="show" className="flex flex-wrap items-end gap-2"><span className="self-center text-xs text-slate-500">Mağazada yeniden göster</span></LifecycleForm> : <form action={updateAppLifecycle} className="flex flex-wrap items-end gap-2"><input type="hidden" name="appId" value={app.id} /><input type="hidden" name="action" value="hide" /><label className="grid gap-1 text-xs font-semibold text-slate-500">Geçici kaldırma süresi<select name="hideDays" defaultValue="7" className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900"><option value="1">1 gün</option><option value="7">7 gün</option><option value="30">30 gün</option><option value="90">90 gün</option></select></label><SecurityPassword /><button className="h-10 rounded-xl border border-amber-200 bg-amber-50 px-3 text-xs font-bold text-amber-800">Geçici kaldır</button></form>}
            <LifecycleForm appId={app.id} action="suspend" className="flex flex-wrap items-end gap-2"><span className="self-center text-xs text-slate-500">Yayını durdur</span></LifecycleForm>
          </>}
          {app.status === 'suspended' && <LifecycleForm appId={app.id} action="publish" className="flex flex-wrap items-end gap-2"><span className="self-center text-xs text-slate-500">Askıyı kaldır ve tekrar yayınla</span></LifecycleForm>}
          {app.status === 'removed' && <LifecycleForm appId={app.id} action="restore" className="flex flex-wrap items-end gap-2"><span className="self-center text-xs text-slate-500">Taslak olarak geri yükle</span></LifecycleForm>}
          {app.status !== 'removed' && <LifecycleForm appId={app.id} action="remove" className="flex flex-wrap items-end gap-2"><span className="self-center text-xs text-slate-500">Mağazadan kaldır</span></LifecycleForm>}
        </div>
      </article>
    })}</div>}
  </section>
}
