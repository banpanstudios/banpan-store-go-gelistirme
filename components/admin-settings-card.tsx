import { updateAdminSettings } from '@/app/actions/admin'

type AdminSettings = {
  requireVerifiedDevelopers: boolean
  allowAppSubmissions: boolean
  downloadReward: number
  purchaseReward: number
  accountPurpose: string
  supportAddress: string
  supportPhone: string
  supportEmail: string
  storeAnnouncement: string
  crexCardEnabled: boolean
  crexAdsEnabled: boolean
  animationsEnabled: boolean
  gameRotationMinutes: number
}

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
}

function Toggle({ name, title, description, checked }: { name: string; title: string; description: string; checked: boolean }) {
  return <label className="flex items-start gap-3 text-sm"><input type="checkbox" name={name} defaultChecked={checked} className="mt-1 size-4 accent-blue-600" /><span><b className="block">{title}</b><span className="text-slate-600">{description}</span></span></label>
}

export function AdminSettingsCard({ settings }: { settings: AdminSettings }) {
  return <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
    <h2 className="text-xl font-black">Mağaza, hesap ve Crex ayarları</h2>
    <p className="mt-1 text-sm text-slate-600">Hesap amacını, herkese açık iletişim bilgilerini, mağaza görünümünü ve Crex seçeneklerini buradan yönet.</p>
    <form action={updateAdminSettings} className="mt-5 grid gap-5">
      <Toggle name="requireVerifiedDevelopers" title="Doğrulanmış geliştiriciler" description="Yayın başvuruları için hesap doğrulaması gerekir." checked={settings.requireVerifiedDevelopers} />
      <Toggle name="allowAppSubmissions" title="Yeni başvuruları kabul et" description="Kapalı olduğunda yeni uygulama ve yayın başvuruları durur." checked={settings.allowAppSubmissions} />
      <div className="grid gap-4 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold sm:col-span-2">Hesapların açılma amacı<textarea name="accountPurpose" required minLength={10} maxLength={500} rows={3} defaultValue={settings.accountPurpose} className="rounded-xl border border-slate-200 bg-white p-3 font-normal" /><span className="text-xs font-normal text-slate-500">Mağaza ziyaretçilerine açıklama olarak gösterilir.</span></label>
        <label className="grid gap-1.5 text-sm font-semibold">İşletme / destek adresi<input name="supportAddress" maxLength={180} defaultValue={settings.supportAddress} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal" /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Destek e-postası<input name="supportEmail" type="email" maxLength={254} defaultValue={settings.supportEmail} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal" /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Destek telefonu<input name="supportPhone" type="tel" maxLength={40} defaultValue={settings.supportPhone} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal" /></label>
        <label className="grid gap-1.5 text-sm font-semibold">Mağaza duyurusu<input name="storeAnnouncement" maxLength={180} defaultValue={settings.storeAnnouncement} className="h-11 rounded-xl border border-slate-200 bg-white px-3 font-normal" /></label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-sm font-semibold">Uygulama indirme ödülü (Crex)<input type="number" name="downloadReward" min="0" max="10000" step="1" required defaultValue={settings.downloadReward} className="h-11 rounded-xl border border-slate-200 px-3" /><span className="text-xs font-normal text-slate-500">Kullanıcı başına, uygulama başına bir kez verilir.</span></label>
        <label className="grid gap-1.5 text-sm font-semibold">Uygulama satın alma ödülü (Crex)<input type="number" name="purchaseReward" min="0" max="10000" step="1" required defaultValue={settings.purchaseReward} className="h-11 rounded-xl border border-slate-200 px-3" /><span className="text-xs font-normal text-slate-500">Her başarılı satın alımda verilir.</span></label>
        <label className="grid gap-1.5 text-sm font-semibold">Oyun görseli ve Crex tanıtımı döngüsü (dakika)<input type="number" name="gameRotationMinutes" min="1" max="60" step="1" required defaultValue={settings.gameRotationMinutes} className="h-11 rounded-xl border border-slate-200 px-3" /><span className="text-xs font-normal text-slate-500">Varsayılan: 5 dakika.</span></label>
      </div>
      <div className="grid gap-4 rounded-2xl border border-slate-200 p-4 sm:grid-cols-2">
        <Toggle name="crexCardEnabled" title="BANPAN Pay sanal mağaza kartı" description="Crex bakiyesini mağaza içi harcama için gösterir; gerçek ödeme kartı değildir." checked={settings.crexCardEnabled} />
        <Toggle name="crexAdsEnabled" title="Crex tanıtım alanı" description="Vitrinde Crex mağazasına ait tanıtım kartlarını gösterir." checked={settings.crexAdsEnabled} />
        <Toggle name="animationsEnabled" title="Hareketli vitrin efektleri" description="Mağaza kartlarının yumuşak animasyonlarını etkinleştirir." checked={settings.animationsEnabled} />
      </div>
      <div className="flex flex-wrap items-end gap-3"><SecurityPassword /><button className="h-10 rounded-xl bg-slate-950 px-4 text-sm font-bold text-white">Ayarları kaydet</button></div>
    </form>
  </section>
}
