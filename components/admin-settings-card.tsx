'use client'

import { useState } from 'react'
import { updateAdminSettings } from '@/app/actions/admin'
import { STORE_STYLES } from '@/lib/store-style'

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
  storeAccent: string
  loginMessage: string
  crexCardEnabled: boolean
  crexAdsEnabled: boolean
  adHourPrice: number
  animationsEnabled: boolean
  gameRotationMinutes: number
  storeStyle: string
  transitionDurationMs: number
  launchDurationMs: number
  adminPortalUrl: string
}

const pages = [
  { id: 'store', title: 'Mağaza', description: 'Stil, animasyon ve iletişim', marker: '01' },
  { id: 'accounts', title: 'Hesaplar', description: 'Geliştirici ve başvuru kuralları', marker: '02' },
  { id: 'crex', title: 'Crex', description: 'Ödüller ve vitrin seçenekleri', marker: '03' },
  { id: 'review', title: 'Paket inceleme', description: 'Dosya güvenliği ve süreç bilgisi', marker: '04' },
]

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-400">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="admin-input h-10 min-w-36 rounded-xl border px-3 text-sm outline-none" /></label>
}

function Toggle({ name, title, description, checked }: { name: string; title: string; description: string; checked: boolean }) {
  return <label className="admin-toggle flex items-start gap-3 rounded-2xl border p-4 text-sm"><input type="checkbox" name={name} defaultChecked={checked} className="mt-1 size-4 accent-violet-400" /><span><b className="block text-slate-100">{title}</b><span className="text-slate-400">{description}</span></span></label>
}

function SettingsField({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return <label className="grid gap-1.5 text-sm font-semibold text-slate-200">{label}{children}{hint && <span className="text-xs font-normal text-slate-400">{hint}</span>}</label>
}

export function AdminSettingsCard({ settings }: { settings: AdminSettings }) {
  const [activePage, setActivePage] = useState('store')
  return <section id="admin-settings" className="admin-settings mt-8 overflow-hidden rounded-3xl border p-0 shadow-2xl">
    <header className="border-b border-white/10 px-6 py-6 sm:px-8"><p className="text-xs font-bold uppercase tracking-[.18em] text-violet-300">Kontrol alanı</p><h2 className="mt-2 text-2xl font-black text-white">Mağaza ayarları</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-slate-400">Ayarlarınızı konu başlıklarına göre ayrı sayfalarda düzenleyin.</p></header>
    <form action={updateAdminSettings} className="grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <nav aria-label="Ayar sayfaları" className="flex gap-2 overflow-x-auto border-b border-white/10 p-4 lg:flex-col lg:border-b-0 lg:border-r lg:p-5">
        {pages.map((page) => <button key={page.id} type="button" onClick={() => setActivePage(page.id)} aria-current={activePage === page.id ? 'page' : undefined} className={`admin-settings-tab min-w-44 rounded-2xl border p-3 text-left transition lg:min-w-0 ${activePage === page.id ? 'is-active' : ''}`}><span className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white/5 font-mono text-xs text-violet-300">{page.marker}</span><span><b className="block text-sm">{page.title}</b><span className="text-xs text-slate-400">{page.description}</span></span></span></button>)}
      </nav>
      <div className="min-w-0 p-5 sm:p-8">
        <div hidden={activePage !== 'store'} className="grid gap-5">
          <div><h3 className="text-lg font-bold text-white">Mağaza ve iletişim</h3><p className="mt-1 text-sm text-slate-400">Ziyaretçilerin göreceği temel mağaza bilgileri.</p></div>
          <SettingsField label="Hesapların açılma amacı" hint="Mağaza ziyaretçilerine açıklama olarak gösterilir."><textarea name="accountPurpose" required minLength={10} maxLength={500} rows={3} defaultValue={settings.accountPurpose} className="admin-input rounded-xl border p-3 font-normal" /></SettingsField>
          <div className="grid gap-4 sm:grid-cols-2">
            <SettingsField label="İşletme / destek adresi"><input name="supportAddress" maxLength={180} defaultValue={settings.supportAddress} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
            <SettingsField label="Destek e-postası"><input name="supportEmail" type="email" maxLength={254} defaultValue={settings.supportEmail} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
            <SettingsField label="Destek telefonu"><input name="supportPhone" type="tel" maxLength={40} defaultValue={settings.supportPhone} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
            <SettingsField label="Mağaza duyurusu"><input name="storeAnnouncement" maxLength={180} defaultValue={settings.storeAnnouncement} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
            <SettingsField label="Mağazanın varsayılan vurgu rengi" hint="Kullanıcılar kişisel renklerini profil ayarlarından seçebilir."><input name="storeAccent" type="color" required pattern="#[0-9a-fA-F]{6}" defaultValue={settings.storeAccent} className="admin-input h-11 w-full rounded-xl border p-1.5" /></SettingsField>
            <SettingsField label="Giriş ekranı mesajı" hint="Giriş ve kayıt sayfalarında görünür."><input name="loginMessage" required minLength={4} maxLength={120} defaultValue={settings.loginMessage} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#100e15] p-5">
            <p className="font-bold text-slate-100">Mağaza editörü</p>
            <p className="mt-1 text-xs leading-5 text-slate-400">Stil seçimi tüm kullanıcıların mağazasına uygulanır. Stil değiştiğinde kullanıcılar yaklaşık 1 dakika süren güncelleme ekranı görür ve ardından yeni görünüm yüklenir.</p>
            <fieldset className="mt-4">
              <legend className="text-sm font-semibold text-slate-200">Mağaza stili</legend>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {STORE_STYLES.map((style) => <label key={style.id} className="admin-toggle flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm">
                  <input type="radio" name="storeStyle" value={style.id} defaultChecked={settings.storeStyle === style.id} required className="mt-1 size-4 accent-violet-500" />
                  <span><b className="block text-slate-100">{style.label}</b><span className="text-xs text-slate-400">{style.summary}</span></span>
                </label>)}
              </div>
            </fieldset>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <SettingsField label="Geçiş animasyonu süresi (ms)" hint="Kart, menü ve sayfa geçişlerinin hızı. 100–2000 ms, varsayılan 320 ms."><input type="number" name="transitionDurationMs" min="100" max="2000" step="10" required defaultValue={settings.transitionDurationMs} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
              <SettingsField label="Açılış ekranı süresi (ms)" hint="Açılış ekranının görünme süresi. 1000–12000 ms, varsayılan 4000 ms."><input type="number" name="launchDurationMs" min="1000" max="12000" step="500" required defaultValue={settings.launchDurationMs} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
            </div>
          </div>
        </div>
        <div hidden={activePage !== 'accounts'} className="grid gap-5">
          <div><h3 className="text-lg font-bold text-white">Hesap ve başvuru kuralları</h3><p className="mt-1 text-sm text-slate-400">Yeni geliştiricilerin ve yayın başvurularının koşulları.</p></div>
          <Toggle name="requireVerifiedDevelopers" title="Doğrulanmış geliştiriciler" description="Yayın başvuruları için hesap doğrulaması gerekir." checked={settings.requireVerifiedDevelopers} />
          <Toggle name="allowAppSubmissions" title="Yeni başvuruları kabul et" description="Kapalı olduğunda yeni uygulama ve yayın başvuruları durur." checked={settings.allowAppSubmissions} />
          <SettingsField label="Yönetici giriş portalı adresi" hint="Giriş ekranındaki yönetici hesabı bağlantısı 15 saniyelik yönlendirmeden sonra bu adresi açar; girişten sonra /admin sayfasına geri dönülür."><input type="url" name="adminPortalUrl" required pattern="https://.*" maxLength={300} defaultValue={settings.adminPortalUrl} className="admin-input h-11 rounded-xl border px-3 font-normal" /></SettingsField>
        </div>
        <div hidden={activePage !== 'crex'} className="grid gap-5">
          <div><h3 className="text-lg font-bold text-white">Crex ve vitrin</h3><p className="mt-1 text-sm text-slate-400">Ödül miktarlarını ve mağaza deneyimini yönetin.</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <SettingsField label="Uygulama indirme ödülü (Crex)" hint="Kullanıcı başına, uygulama başına bir kez verilir."><input type="number" name="downloadReward" min="0" max="10000" step="1" required defaultValue={settings.downloadReward} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
            <SettingsField label="Uygulama satın alma ödülü (Crex)" hint="Her başarılı satın alımda verilir."><input type="number" name="purchaseReward" min="0" max="10000" step="1" required defaultValue={settings.purchaseReward} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
            <SettingsField label="Vitrin döngüsü (dakika)" hint="Varsayılan: 5 dakika."><input type="number" name="gameRotationMinutes" min="1" max="60" step="1" required defaultValue={settings.gameRotationMinutes} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
            <SettingsField label="Sponsorlu reklam saatlik ücreti (Crex)" hint="Ana sayfa sağındaki sponsorlu alan için 1 saatlik yayın ücreti. Varsayılan: 4 Crex."><input type="number" name="adHourPrice" min="1" max="1000" step="1" required defaultValue={settings.adHourPrice} className="admin-input h-11 rounded-xl border px-3" /></SettingsField>
          </div>
          <div className="grid gap-3">
            <Toggle name="crexCardEnabled" title="BANPAN Pay sanal mağaza kartı" description="Crex bakiyesini mağaza içi harcama için gösterir; gerçek ödeme kartı değildir." checked={settings.crexCardEnabled} />
            <Toggle name="crexAdsEnabled" title="Crex tanıtım alanı" description="Vitrinde Crex mağazasına ait tanıtım kartlarını gösterir." checked={settings.crexAdsEnabled} />
            <Toggle name="animationsEnabled" title="Hareketli vitrin efektleri" description="Mağaza kartlarının yumuşak animasyonlarını etkinleştirir." checked={settings.animationsEnabled} />
          </div>
        </div>
        <div hidden={activePage !== 'review'} className="grid gap-4">
          <div><h3 className="text-lg font-bold text-white">Paket inceleme merkezi</h3><p className="mt-1 text-sm leading-6 text-slate-400">Paket adı, dosya biçimi, zorunlu doğrulama dosyası ve Ed25519 geliştirici imzası inceleme kartında görünür.</p></div>
          <div className="rounded-2xl border border-white/10 bg-[#100e15] p-5"><p className="font-bold text-slate-100">Güvenli dosya doğrulama</p><p className="mt-2 text-sm leading-6 text-slate-400">MSIX için Appx manifesti, blok haritası ve imza dosyası; PWA ZIP için index.html, web manifest ve service worker sunucuda denetlenir. Her iki paket türünün kök dizininde storego-verification.txt dosyası ve içinde tam 175069 değeri bulunmalıdır. Ed25519 imzası paketin SHA-256 özetine ve kayıtlı geliştirici açık anahtarına göre doğrulanır. Dosya hiçbir aşamada çalıştırılmaz.</p></div>
          <div className="rounded-2xl border border-white/10 bg-[#100e15] p-5"><p className="font-bold text-slate-100">İnceleme kararı yönetici onayındadır</p><p className="mt-2 text-sm leading-6 text-slate-400">Başlık imzası tek başına dosyanın güvenli olduğunu kanıtlamaz. Paketi ayrıca güvenlik ve gizlilik kurallarına göre değerlendir; şüpheli dosyaları indirme ya da çalıştırma.</p></div>
          <p className="text-xs leading-5 text-slate-400">Bu sekme bilgi amaçlıdır. Paket başlığını tekrar denetleme işlemi her uygulamanın inceleme kartındaki yönetici onayıyla yapılır.</p>
        </div>
        <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-t border-white/10 pt-5"><p className="max-w-sm text-xs leading-5 text-slate-400">Kaydetme işlemi tüm ayar sayfalarındaki mevcut değerleri korur.</p><div className="flex flex-wrap items-end gap-3"><SecurityPassword /><button className="admin-primary-button h-10 rounded-xl px-5 text-sm font-bold text-white">Ayarları kaydet</button></div></div>
      </div>
    </form>
  </section>
}
