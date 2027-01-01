'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Check, ImagePlus, KeyRound, LogOut, MessageCircle, Palette, ShieldCheck, SlidersHorizontal, UserRound, X } from 'lucide-react'
import { saveProfilePhoto, saveUserContactDetails, updateAccountProfile, updateUserSettings } from '@/app/actions/settings'
import { authClient } from '@/lib/auth-client'
import { DirectMessageCenter } from '@/components/direct-message-center'
import { PatternSettings } from '@/components/pattern-settings'
import { TwoFactorSettings } from '@/components/two-factor-settings'

type Settings = { twoFactorEnabled: boolean; passkeysEnabled: boolean; notificationsEnabled: boolean; defenderEnabled: boolean; language: string; theme: string; animationSpeed: string }
type Contact = { phone: string; addressLine: string; city: string; country: string } | null
type Section = 'profile' | 'security' | 'preferences' | 'messages'

async function makeAvatarFile(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Fotoğraf düzenleyicisi açılamadı.')
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', 0.84))
  if (!blob) throw new Error('Fotoğraf WebP biçimine dönüştürülemedi.')
  return new File([blob], 'profile.webp', { type: 'image/webp' })
}

export function AccountSettingsPanel({ user, initialSettings, contactDetails, onClose, onLogout }: { user: { id: string; name: string; email: string; image: string | null }; initialSettings: Settings | null; contactDetails: Contact; onClose: () => void; onLogout: () => void }) {
  const router = useRouter()
  const [section, setSection] = useState<Section>('profile')
  const [name, setName] = useState(user.name)
  const [image, setImage] = useState(user.image)
  const [settings, setSettings] = useState<Settings>(initialSettings ?? { twoFactorEnabled: false, passkeysEnabled: false, notificationsEnabled: true, defenderEnabled: true, language: 'tr', theme: 'transparent', animationSpeed: 'normal' })
  const [pending, startTransition] = useTransition()
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function savePreference(next: Partial<Settings>) {
    setError('')
    try {
      const saved = await updateUserSettings(next)
      setSettings((current) => ({ ...current, ...saved }))
      setNotice('Ayarların kaydedildi.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Ayar kaydedilemedi.')
    }
  }

  function saveName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    startTransition(async () => {
      try {
        const result = await updateAccountProfile({ name })
        setName(result.name)
        setNotice('Profil adın güncellendi.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Profil kaydedilemedi.')
      }
    })
  }

  async function uploadPhoto(file?: File) {
    if (!file) return
    setError('')
    setNotice('Fotoğraf hazırlanıyor…')
    startTransition(async () => {
      try {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) throw new Error('20 MB’tan küçük JPG, PNG veya WebP fotoğraf seç.')
        const photo = await makeAvatarFile(file)
        const formData = new FormData()
        formData.set('photo', photo)
        const result = await saveProfilePhoto(formData)
        setImage(result.image)
        setNotice('Profil fotoğrafın güncellendi.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Profil fotoğrafı yüklenemedi.')
        setNotice('')
      }
    })
  }

  async function addPasskey() {
    setError('')
    try {
      const result = await authClient.passkey.addPasskey({ name: `${name} cihazı` })
      if (result.error) throw new Error('Bu cihaza geçiş anahtarı eklenemiyor! Hata olduğunu düşünüyorsanız bunu bildirin!')
      setSettings((current) => ({ ...current, passkeysEnabled: true }))
      await updateUserSettings({ passkeysEnabled: true })
      setNotice('Geçiş anahtarın eklendi.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Geçiş anahtarı eklenemedi.')
    }
  }

  const sections: { id: Section; label: string; icon: typeof UserRound }[] = [
    { id: 'profile', label: 'Profil', icon: UserRound },
    { id: 'security', label: 'Güvenlik', icon: ShieldCheck },
    { id: 'preferences', label: 'Tercihler', icon: SlidersHorizontal },
    { id: 'messages', label: 'Mesajlar', icon: MessageCircle },
  ]

  return <div className="account-panel-backdrop" onClick={onClose}>
    <section className="account-panel" role="dialog" aria-modal="true" aria-labelledby="account-panel-title" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header className="account-panel-header">
        <div><p className="account-eyebrow">BANPAN HESABIN</p><h2 id="account-panel-title">Profil ve ayarlar</h2><p>Temel bilgiler ve tercihler, tek yerde.</p></div>
        <button type="button" className="account-close" aria-label="Profil ve ayarları kapat" autoFocus onClick={onClose}><X aria-hidden="true" /></button>
      </header>
      <nav className="account-tabs" aria-label="Hesap bölümleri" role="tablist">
        {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" id={`account-tab-${id}`} aria-controls={`account-content-${id}`} aria-selected={section === id} className={section === id ? 'is-active' : ''} onClick={() => { setSection(id); setNotice(''); setError('') }}><Icon aria-hidden="true" />{label}</button>)}
      </nav>
      {notice && <p className="account-message" role="status"><Check aria-hidden="true" />{notice}</p>}
      {error && <p className="account-error" role="alert">{error}</p>}

      <div className="account-panel-content" id={`account-content-${section}`} role="tabpanel" aria-labelledby={`account-tab-${section}`} tabIndex={0}>
        {section === 'profile' && <div className="account-section-stack">
          <section className="account-profile-card">
            <div className="account-avatar-wrap">{image ? <img src={image} alt={`${name} profil fotoğrafı`} /> : <span aria-label="Profil fotoğrafı yok">{name.slice(0, 1).toLocaleUpperCase('tr-TR') || <UserRound aria-hidden="true" />}</span>}</div>
            <div className="account-profile-info"><p className="account-eyebrow">PROFİL FOTOĞRAFI</p><strong>{name}</strong><span>{user.email}</span><label className="account-action-link"><ImagePlus aria-hidden="true" />{pending ? 'Yükleniyor…' : image ? 'Fotoğrafı değiştir' : 'Fotoğraf ekle'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { void uploadPhoto(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} disabled={pending} /></label><small>JPG, PNG veya WebP. Fotoğraf 512px’e küçültülür.</small></div>
          </section>
          <form className="account-form-card" onSubmit={saveName}><label htmlFor="account-display-name">Görünen ad</label><div className="account-inline-form"><input id="account-display-name" required minLength={2} maxLength={80} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} /><button type="submit" disabled={pending}>{pending ? 'Kaydediliyor…' : 'Adı kaydet'}</button></div><p>E-posta adresin ve giriş yöntemin değiştirilmez.</p></form>
          <details className="account-details"><summary>İsteğe bağlı iletişim bilgileri</summary><form action={async (formData) => { await saveUserContactDetails(formData); setNotice('İletişim bilgilerin kaydedildi.') }} className="account-contact-form"><p>Bu alanlar mağazada herkese gösterilmez.</p><label>Telefon<input name="phone" type="tel" maxLength={40} defaultValue={contactDetails?.phone ?? ''} autoComplete="tel" /></label><label>Ülke<input name="country" maxLength={100} defaultValue={contactDetails?.country ?? ''} autoComplete="country-name" /></label><label>Şehir / ilçe<input name="city" maxLength={100} defaultValue={contactDetails?.city ?? ''} autoComplete="address-level2" /></label><label>Mahalle / bölge<input name="addressLine" maxLength={180} defaultValue={contactDetails?.addressLine ?? ''} autoComplete="address-line1" /></label><button type="submit">Bilgileri kaydet</button></form></details>
        </div>}

        {section === 'security' && <div className="account-section-stack"><div className="account-section-intro"><p className="account-eyebrow">HESABINI KORU</p><h3>Güvenlik</h3><p>Oturum açma ve ek doğrulama yöntemlerini yönet.</p></div><TwoFactorSettings /><PatternSettings /><section className="account-security-row"><span className="account-option-icon"><KeyRound aria-hidden="true" /></span><span className="account-option-copy"><strong>Geçiş anahtarı</strong><small>Yüzün, parmak izin veya cihaz PIN’inle giriş yap.</small></span><button type="button" onClick={() => void addPasskey()} disabled={pending}>{settings.passkeysEnabled ? 'Başka ekle' : 'Ekle'}</button></section><button type="button" className="account-logout" onClick={onLogout}><LogOut aria-hidden="true" />Çıkış yap</button></div>}

        {section === 'preferences' && <div className="account-section-stack"><div className="account-section-intro"><p className="account-eyebrow">KİŞİSELLEŞTİR</p><h3>Tercihler</h3><p>Görünüm ve bildirim ayarlarını sade şekilde düzenle.</p></div><section className="account-preference-card"><label htmlFor="account-theme"><Palette aria-hidden="true" /><span><strong>Mağaza görünümü</strong><small>Mağaza arka planını seç.</small></span></label><select id="account-theme" value={settings.theme.startsWith('personal:') ? 'personal' : settings.theme === 'light' ? 'white' : settings.theme === 'dark' ? 'black' : ['transparent', 'black', 'white', 'login'].includes(settings.theme) ? settings.theme : 'transparent'} onChange={(event) => { const value = event.target.value === 'personal' ? `personal:${settings.theme.match(/^personal:(#[0-9a-fA-F]{6})$/)?.[1] ?? '#58c8f4'}` : event.target.value; void savePreference({ theme: value }) }}><option value="transparent">Şeffaf</option><option value="black">Siyah</option><option value="white">Beyaz</option><option value="login">Giriş ekranı</option><option value="personal">Kişisel renk</option></select></section>
          {settings.theme.startsWith('personal:') && <label className="account-preference-card"><span><Palette aria-hidden="true" /><span><strong>Vurgu rengi</strong><small>Kendi rengini seç.</small></span></span><input aria-label="Kişisel vurgu rengi" type="color" value={settings.theme.slice(9)} onChange={(event) => void savePreference({ theme: `personal:${event.target.value}` })} /></label>}
          <section className="account-preference-card"><label htmlFor="account-language"><span><strong>Dil</strong><small>Hesap arayüzü dili.</small></span></label><select id="account-language" value={settings.language} onChange={(event) => void savePreference({ language: event.target.value })}><option value="tr">Türkçe</option><option value="en">English</option></select></section>
          <section className="account-preference-card"><label htmlFor="account-animation"><span><strong>Animasyon hızı</strong><small>Geçiş ve duyuru animasyonları.</small></span></label><select id="account-animation" value={settings.animationSpeed} onChange={(event) => void savePreference({ animationSpeed: event.target.value })}><option value="slow">Yavaş</option><option value="normal">Normal</option><option value="fast">Hızlı</option></select></section>
          <button type="button" className="account-toggle-row" aria-pressed={settings.notificationsEnabled} onClick={() => void savePreference({ notificationsEnabled: !settings.notificationsEnabled })}><Bell aria-hidden="true" /><span><strong>Mağaza bildirimleri</strong><small>Yayın durumu ve hesap güncellemeleri.</small></span><span className={`account-switch${settings.notificationsEnabled ? ' is-on' : ''}`} aria-hidden="true" /></button>
          <button type="button" className="account-toggle-row" aria-pressed={settings.defenderEnabled} onClick={() => void savePreference({ defenderEnabled: !settings.defenderEnabled })}><ShieldCheck aria-hidden="true" /><span><strong>BANPAN Defender</strong><small>Bu mağazadaki hızlı güvenlik kısayolları.</small></span><span className={`account-switch${settings.defenderEnabled ? ' is-on' : ''}`} aria-hidden="true" /></button>
        </div>}

        {section === 'messages' && <DirectMessageCenter viewerId={user.id} />}
      </div>
    </section>
  </div>
}
