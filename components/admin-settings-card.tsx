import { updateAdminSettings } from '@/app/actions/admin'

type AdminSettings = {
  requireVerifiedDevelopers: boolean
  allowAppSubmissions: boolean
  downloadReward: number
  purchaseReward: number
}

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
}

export function AdminSettingsCard({ settings }: { settings: AdminSettings }) {
  return <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
    <h2 className="text-xl font-black">Mağaza ve Crex ayarları</h2>
    <p className="mt-1 text-sm text-slate-600">Başvuru şartlarını ve kullanıcı ödüllerini yönet.</p>
    <form action={updateAdminSettings} className="mt-5 grid gap-5">
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="requireVerifiedDevelopers" defaultChecked={settings.requireVerifiedDevelopers} className="mt-1 size-4 accent-blue-600" /><span><b className="block">Doğrulanmış geliştiriciler</b><span className="text-slate-600">Yayın başvuruları için hesap doğrulaması gerekir.</span></span></label>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" name="allowAppSubmissions" defaultChecked={settings.allowAppSubmissions} className="mt-1 size-4 accent-blue-600" /><span><b className="block">Yeni başvuruları kabul et</b><span className="text-slate-600">Kapalı olduğunda yeni uygulama ve yayın başvuruları durur.</span></span></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">Uygulama indirme ödülü (Crex)<input type="number" name="downloadReward" min="0" max="10000" step="1" required defaultValue={settings.downloadReward} className="h-11 rounded-xl border border-slate-200 px-3" /><span className="text-xs font-normal text-slate-500">Kullanıcı başına, uygulama başına bir kez verilir.</span></label>
        <label className="grid gap-1.5 text-sm font-semibold">Uygulama satın alma ödülü (Crex)<input type="number" name="purchaseReward" min="0" max="10000" step="1" required defaultValue={settings.purchaseReward} className="h-11 rounded-xl border border-slate-200 px-3" /><span className="text-xs font-normal text-slate-500">Her başarılı Crex satın alımında verilir.</span></label>
      </div>
      <div className="flex flex-wrap items-end gap-3"><SecurityPassword /><button className="h-10 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white">Ayarları kaydet</button></div>
    </form>
  </section>
}
