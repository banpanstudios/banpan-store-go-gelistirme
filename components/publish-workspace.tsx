'use client'

import { createApp, submitPublishRequest } from '@/app/actions/apps'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { upload } from '@vercel/blob/client'
import { uploadPackageFile } from '@/components/package-upload'
import { signPackageFile } from '@/lib/package-signing-client'
import { ArrowLeft, ArrowUpRight, Check, FileUp, PackagePlus, ShieldCheck, UserRound } from 'lucide-react'

type App = { id: string; name: string; description: string; status: string; reviewStage: string; reviewReason: string | null; packageName?: string | null; packageFileName?: string | null; packageFormat?: string | null; packageFormatVerified?: boolean; packageSignatureVerified?: boolean; packageFileType?: string | null; packageSecurityPassed?: boolean; packageSecurityReason?: string | null; banpanSignatureVerified?: boolean; authenticodeStatus?: string | null }
const categories = ['Üretkenlik', 'Tasarım', 'İletişim', 'İş', 'Eğitim', 'Finans', 'Sağlık', 'Fotoğraf', 'Video', 'Müzik', 'Oyun', 'Spor', 'Alışveriş', 'Seyahat', 'Haberler', 'Hava durumu', 'Kitaplar', 'Çizim', 'Geliştirici araçları', 'Verimlilik', 'Sosyal', 'Eğlence', 'Yaşam tarzı', 'Çocuk', 'Aile', 'Yapay zeka', 'Bulut depolama', 'Güvenlik', 'VPN', 'Şifre yöneticisi', 'Takvim', 'Görev yönetimi', 'Notlar', 'E-posta', 'Tarayıcı', 'Haritalar', 'Ulaşım', 'Yemek', 'Meditasyon', 'Dil öğrenme', 'Bilim', 'Kariyer', 'Pazarlama', 'Satış', 'Muhasebe', 'Proje yönetimi', 'İşbirliği', 'Veri analizi', 'Kodlama', 'Test', 'DevOps', 'İşletim sistemi', 'Masaüstü', 'Mobil', 'Erişilebilirlik', 'Açık kaynak', 'Kurumsal', 'Diğer']
const fieldClass = 'h-12 w-full rounded-xl border border-[#dce3ed] bg-white px-4 text-sm outline-none transition placeholder:text-[#97a2b3] focus:border-[#0067c0] focus:ring-4 focus:ring-[#0067c0]/10'
const areaClass = 'min-h-28 w-full rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-[#97a2b3] focus:border-[#0067c0] focus:ring-4 focus:ring-[#0067c0]/10'

export function PublishWorkspace({ apps, initialAppId, verified, userId, allowSubmissions, hasSigningKey, hasAccessKey, storeHomeHref }: { apps: App[]; initialAppId: string; verified: boolean; userId: string; allowSubmissions: boolean; hasSigningKey: boolean; hasAccessKey: boolean; storeHomeHref: string }) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState(initialAppId || apps.find((app) => app.status === 'draft')?.id || '')
  const [step, setStep] = useState<'add' | 'submit'>(initialAppId || apps.length ? 'submit' : 'add')
  const [notice, setNotice] = useState('')
  const [packageName, setPackageName] = useState(apps.find((app) => app.id === initialAppId)?.packageName ?? apps.find((app) => app.status === 'draft')?.packageName ?? '')
  const [packageReason, setPackageReason] = useState('')
  const [pending, setPending] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [publishMode, setPublishMode] = useState<'immediate' | 'scheduled' | 'after_certification'>('immediate')
  const selected = apps.find((app) => app.id === selectedId)

  async function addApplication(formData: FormData) {
    setError('')
    const version = String(formData.get('version') ?? '').trim()
    const submittedPackageName = String(formData.get('packageName') ?? '').trim()
    const submittedPackageReason = String(formData.get('packageReason') ?? '').trim()
    if (!/^[a-zA-Z0-9._-]{2,100}$/.test(submittedPackageName)) {
      setError('Paket adı 2–100 karakter olmalı; harf, sayı, nokta, alt çizgi ve tire kullan.')
      return
    }
    if (submittedPackageReason.length < 10 || submittedPackageReason.length > 1200) {
      setError('Paketin amacını 10–1200 karakter arasında açıkla.')
      return
    }
    setPackageName(submittedPackageName)
    setPackageReason(submittedPackageReason)
    if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) {
      setError('Sürüm biçimi geçersiz. Örnek: 1.2.3')
      return
    }
    setPending(true); setUploadProgress(0)
    try {
      const file = formData.get('package')
      if (!(file instanceof File) || file.size === 0) throw new Error('Yüklenecek uygulama paketini seç.')
      if (file.size > 250 * 1024 * 1024) throw new Error('Paket boyutu 250 MB altında olmalı.')
      if (!/\.zip$/i.test(file.name)) throw new Error('Yalnızca mağaza ZIP paketi (.zip) yüklenebilir. APK kabul edilmez.')
      const signingKeyFile = formData.get('signingKeyFile')
      const signingKeyPassphrase = String(formData.get('signingKeyPassphrase') ?? '')
      if (!hasSigningKey) throw new Error('Paket yüklemeden önce Geliştirici ayarları bölümünden Ed25519 anahtar çifti oluştur.')
      if (!(signingKeyFile instanceof File) || signingKeyFile.size === 0) throw new Error('Şifreli geliştirici özel anahtar yedeğini seç.')
      setNotice('Paket geliştirici anahtarıyla imzalanıyor…')
      const signedPackage = await signPackageFile(file, signingKeyFile, signingKeyPassphrase)
      const blob = await uploadPackageFile(file, userId, setUploadProgress, { packageName: submittedPackageName, sha256: signedPackage.sha256, signature: signedPackage.signature })
      setUploadProgress(null)
      const appData = new FormData()
      for (const key of ['name', 'version', 'category', 'description']) {
        const value = formData.get(key)
        if (value) appData.set(key, value)
      }
      appData.set('packageUrl', blob.url)
      appData.set('packageName', submittedPackageName)
      appData.set('packageFileName', file.name)
      const result = await createApp(appData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      const createdId = result.id
      setSelectedId(createdId)
      setNotice('Paket yüklendi ve uygulaman taslaklara eklendi. Şimdi yayın başvurusunu tamamlayabilirsin.')
      router.refresh()
      setStep('submit')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''
      setError(/401|unauthorized|unauthenticated/i.test(message) ? 'Oturum doğrulanamadı (401). Yeniden giriş yapıp paketi tekrar yükle.' : message || 'Paket yüklenemedi. ZIP paketini, banpan-meta-verifier.txt dosyasını ve oturumunu kontrol et.')
    } finally { setPending(false); setUploadProgress(null) }
  }

  async function sendApplication(formData: FormData) {
    setPending(true); setError('')
    try {
      const shots = formData.getAll('screenshotFiles').filter((item): item is File => item instanceof File && item.size > 0)
      const screenshotsDescription = String(formData.get('screenshotsDescription') ?? '').trim()
      if (shots.length < 3 || shots.length > 14) throw new Error('Sertifikasyon için 3 ile 14 arasında ekran görüntüsü seç.')
      if (screenshotsDescription.length < 10 || screenshotsDescription.length > 1200) throw new Error('Ekran görüntülerini açıklayan metin 10–1200 karakter arasında olmalı.')
      const urls: string[] = []
      for (const shot of shots) {
        if (!/\.(png|jpe?g|webp)$/i.test(shot.name) || shot.size > 8 * 1024 * 1024) throw new Error('Ekran görüntüleri PNG, JPG veya WebP olmalı ve 8 MB altında kalmalı.')
        const safeName = shot.name.replace(/[^a-zA-Z0-9._-]/g, '-')
        const blob = await upload(`screenshots/${userId.replace(/[^a-zA-Z0-9_-]/g, '')}/${crypto.randomUUID()}-${safeName}`, shot, { access: 'public', handleUploadUrl: '/api/apps/screenshots/upload', contentType: shot.type })
        urls.push(blob.url)
      }
      formData.delete('screenshotFiles')
      formData.set('screenshots', JSON.stringify(urls))
      const result = await submitPublishRequest(formData)
      if (!result.ok) {
        setError(result.error)
        router.refresh()
        return
      }
      setNotice(`Başvurun alındı ve otomatik kontrolden geçti. Yönetici sertifikasyonuna aktarıldı. Başvuru kimliğin: ${result.submissionId}.`)
      router.refresh()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''
      setError(/401|unauthorized|unauthenticated/i.test(message)
        ? 'Paket yükleme oturumu doğrulanamadı (401). Hesabından çıkıp yeniden giriş yap, ardından tekrar dene.'
        : message || 'Paket yükleme başarısız oldu. Dosya biçimini ve boyutunu kontrol edip tekrar dene.')
    } finally { setPending(false) }
  }

  return <div className="max-w-6xl">
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section>
        {!verified && <div role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Yayınlama için doğrulanmış bir hesap gerekir. E-posta adresini doğruladıktan sonra bu sayfadan devam edebilirsin.</div>}
        {!allowSubmissions && <div role="status" className="mt-6 rounded-2xl border border-[#dce3ed] bg-[#eef2f7] p-4 text-sm leading-6 text-[#536178]">Yönetici yeni uygulama başvurularını geçici olarak duraklattı. Paket yükleme ve yayın başvurusu yeniden açılana kadar kullanılamıyor.</div>}
        {!hasAccessKey && <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Paket yüklemek için <Link href="/developer/settings" className="font-bold underline">geliştirici ayarlarından</Link> rastgele erişim anahtarını oluşturup etkinleştir.</div>}
        {!hasSigningKey && <div role="status" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Önce <Link href="/developer/settings" className="font-bold underline">geliştirici ayarlarından</Link> bir Ed25519 anahtarı oluştur. Özel anahtar şifreli dosya olarak cihazında kalır; sunucuya yalnızca açık anahtar kaydedilir.</div>}
        <div className="mt-8 flex flex-wrap items-center gap-2 rounded-2xl border border-[#e3e9f1] bg-white p-2 sm:w-fit">
          <button type="button" onClick={() => setStep('add')} className={`rounded-xl px-4 py-2.5 text-sm font-bold ${step === 'add' ? 'bg-[#172033] text-white' : 'text-[#758196] hover:bg-[#f5f7fa]'}`}>01 <span className="ml-1">Uygulama bilgileri</span></button>
          <span className="px-1 text-[#c4ccd7]" aria-hidden="true">/</span>
          <button type="button" onClick={() => apps.length && setStep('submit')} disabled={!apps.length || !allowSubmissions} className={`rounded-xl px-4 py-2.5 text-sm font-bold disabled:cursor-not-allowed disabled:opacity-40 ${step === 'submit' ? 'bg-[#172033] text-white' : 'text-[#758196] hover:bg-[#f5f7fa]'}`}>02 <span className="ml-1">Yayın başvurusu</span></button>
        </div>
        <div className="mt-5 rounded-[1.75rem] border border-[#e3e9f1] bg-white p-5 shadow-[0_18px_60px_-40px_rgba(23,32,51,.35)] sm:p-8">
          {step === 'add' ? <form onSubmit={(event) => { event.preventDefault(); void addApplication(new FormData(event.currentTarget)) }} className="grid gap-5">
            <div><h2 className="text-xl font-bold">Uygulama detayları</h2><p className="mt-1 text-sm text-[#718096]">Temel bilgileri ve indirilebilir paket dosyanı ekle.</p></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold">Uygulama adı<input className={fieldClass} name="name" required minLength={2} placeholder="Örn. Odak Ajandası" /></label>
              <label className="grid gap-2 text-sm font-semibold">Sürüm<input className={fieldClass} name="version" required pattern="\d+\.\d+\.\d+([-.][A-Za-z0-9.-]+)?" title="Sürümü 1.2.3 biçiminde gir. Örnek: 1.0.0" defaultValue="1.0.0" placeholder="1.0.0" /><span className="text-xs font-normal text-[#718096]">Örnek: 1.0.0</span></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Paket adı<input className={fieldClass} name="packageName" required minLength={2} maxLength={100} pattern="[A-Za-z0-9._-]{2,100}" value={packageName} onChange={(event) => setPackageName(event.target.value)} placeholder="org.banpan.ornekuygulama" /><span className="text-xs font-normal text-[#718096]">Harf, sayı, nokta, alt çizgi ve tire kullan.</span></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Paket yükleme nedeni<textarea className={areaClass} name="packageReason" required minLength={10} maxLength={1200} value={packageReason} onChange={(event) => setPackageReason(event.target.value)} placeholder="Bu paketin amacını ve neden mağazaya yüklendiğini açıkla." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kategori<select className={fieldClass} name="category">{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kısa açıklama<textarea className={areaClass} name="description" required minLength={10} placeholder="Uygulaman ne işe yarıyor? En az 10 karakter." /></label>
              <label className="sm:col-span-2"><span className="mb-2 block text-sm font-semibold">Uygulama paketi</span><span className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-[#b8c8dd] bg-[#f7faff] px-5 py-8 text-center transition hover:border-[#0067c0]"><FileUp className="size-7 text-[#0067c0]" /><span className="mt-3 text-sm font-bold">Mağaza ZIP paketini seç</span><span className="mt-1 max-w-2xl text-xs leading-5 text-[#7b8798]">Yalnızca .zip · En fazla 250 MB · APK desteklenmez. Paketin kökünde banpan-meta-verifier.txt bulunmalı ve içinde 175069 yazmalı; sistem bunu otomatik doğrular.</span><input name="package" type="file" required accept=".zip,application/zip,application/x-zip-compressed" className="mt-4 max-w-full text-sm" /></span></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Şifreli özel anahtar yedeği<input name="signingKeyFile" type="file" required accept=".json,application/json" className="h-12 w-full rounded-xl border border-[#dce3ed] bg-white px-3 py-2 text-sm" /><span className="text-xs font-normal leading-5 text-[#718096]">Özel anahtar dosyası ve parola yalnızca tarayıcıda kullanılır; sunucuya gönderilmez.</span></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Özel anahtar parolası<input name="signingKeyPassphrase" type="password" required minLength={12} maxLength={200} autoComplete="off" className={fieldClass} placeholder="Anahtar yedeğini oluştururken belirlediğin parola" /></label>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button disabled={pending || !verified || !allowSubmissions || !hasSigningKey || !hasAccessKey} className="h-12 rounded-xl bg-[#0067c0] px-5 font-bold text-white transition hover:bg-[#1258bd] disabled:cursor-not-allowed disabled:opacity-50">{pending ? uploadProgress === null ? 'İmzalanıyor / kaydediliyor…' : `Paket yükleniyor: %${uploadProgress}` : 'İmzala, yükle ve devam et'} <ArrowUpRight className="ml-2 inline size-4" /></button>
          </form> : <form action={sendApplication} className="grid gap-5">
            <div><h2 className="text-xl font-bold">Yayın başvurusu</h2><p className="mt-1 text-sm text-[#718096]">Mağaza ekibinin değerlendirmesi için bilgileri tamamla.</p></div>
            <label className="grid gap-2 text-sm font-semibold">Başvurulacak uygulama<select name="appId" required value={selectedId} onChange={(event) => { const nextApp = apps.find((app) => app.id === event.target.value); setSelectedId(event.target.value); setPackageName(nextApp?.packageName ?? ''); setPackageReason('') }} className={fieldClass}>{apps.map((app) => <option value={app.id} key={app.id}>{app.name} · {app.status === 'draft' ? 'Taslak' : app.status}</option>)}</select></label>
            {selected && <div className="rounded-xl bg-[#f5f8fc] p-4"><p className="font-bold">{selected.name}</p><p className="mt-1 text-sm leading-6 text-[#718096]">{selected.description}</p><p className="mt-2 text-xs font-semibold text-[#536178]">Aşama: {selected.status === 'published' ? 'Yayımlandı' : selected.reviewStage === 'preprocessing_failed' ? 'Ön işlem başarısız' : selected.status === 'rejected' ? 'Reddedildi' : selected.status === 'pending_review' || selected.reviewStage === 'certification' ? 'Yönetici sertifikasyonu' : selected.status === 'approved_waiting' ? 'Sertifikalandı · yayın bekliyor' : selected.status === 'scheduled' ? 'Sertifikalandı · zamanlandı' : 'Taslak'}</p>{selected.reviewReason && <p role="status" className="mt-2 rounded-lg bg-rose-50 p-3 text-xs leading-5 text-rose-800"><strong>İşlem gerekçesi:</strong> {selected.reviewReason}</p>}<p className="mt-2 text-xs text-[#718096]">Paket: {selected.packageFormatVerified ? 'ZIP biçimi doğrulandı' : 'Başvuruda yeniden doğrulanacak'} · {selected.packageSignatureVerified ? 'Ed25519 imzası doğrulandı' : 'İmzalı paket yeniden yüklenmeli'}</p><p className="mt-1 text-xs text-[#718096]">Güvenlik analizi: {selected.packageSecurityPassed ? 'geçti' : selected.packageSecurityReason ? `başarısız · ${selected.packageSecurityReason}` : 'başvuruda çalıştırılacak'} · BANPAN imzası: {selected.banpanSignatureVerified ? 'doğrulandı' : 'başvuruda oluşturulacak'} · BANPAN TXT Meta Verifier: {selected.packageSecurityPassed ? 'geçti' : 'başvuruda doğrulanacak'}</p>{!selected.packageSignatureVerified && <p role="status" className="mt-2 text-xs font-semibold text-amber-800">Bu taslak imzalı paket gereksinimini karşılamıyor. Uygulama bilgileri adımından geliştirici anahtarınla yeniden yükle.</p>}</div>}
            <label className="grid gap-2 text-sm font-semibold">Paket adı<input name="packageName" required minLength={2} maxLength={100} pattern="[A-Za-z0-9._-]{2,100}" value={packageName || selected?.packageName || ''} onChange={(event) => setPackageName(event.target.value)} className={fieldClass} placeholder="org.banpan.ornekuygulama" /></label>
            <label className="grid gap-2 text-sm font-semibold">Paketi neden yüklüyorsun?<textarea name="packageReason" required minLength={10} maxLength={1200} value={packageReason} onChange={(event) => setPackageReason(event.target.value)} className={areaClass} placeholder="Paketin amacını, bu sürümün ne getirdiğini ve dağıtım hedefini açıkla." /></label>
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="grid gap-2 text-sm font-semibold">Geliştirici adı<input name="developerName" required className={fieldClass} placeholder="Şirket veya geliştirici adı" /></label>
              <label className="grid gap-2 text-sm font-semibold">Geliştirici logosu URL (isteğe bağlı)<input name="developerLogo" type="url" className={fieldClass} placeholder="https://..." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Gizlilik politikası URL<input name="policyUrl" type="url" required className={fieldClass} placeholder="https://ornek.com/gizlilik" /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Uygulama içeriği<textarea name="content" required className={areaClass} placeholder="Uygulama özelliklerini ve kullanıcı deneyimini anlat." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Gerekli izinler<textarea name="permissions" required className={areaClass} placeholder="Örn. bildirimler, kamera. İzin yoksa belirt." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Toplanan veriler<textarea name="collectedData" className={areaClass} placeholder="Toplanan veriler veya 'Yok'" /></label>
              <label className="grid gap-2 text-sm font-semibold">Yaş derecelendirmesi<input name="ageRating" required className={fieldClass} placeholder="Örn. 13+" /></label>
              <label className="grid gap-2 text-sm font-semibold">Destek e-postası veya URL<input name="support" required className={fieldClass} placeholder="destek@ornek.com" /></label>
              <label className="grid gap-2 text-sm font-semibold">Fiyatlandırma<select name="pricing" className={fieldClass}><option value="Ücretsiz">Ücretsiz</option><option value="Ücretli">Crex ile ücretli</option></select></label>
              <label className="grid gap-2 text-sm font-semibold">Uygulamada reklam var mı?<select name="containsAds" required className={fieldClass}><option value="Hayır">Hayır</option><option value="Evet">Evet</option></select></label>
              <label className="grid gap-2 text-sm font-semibold">Uygulama fiyatı (Crex)<input name="crexPrice" type="number" min="1" max="100000" step="1" defaultValue="10" className={fieldClass} /><span className="text-xs font-normal text-[#718096]">Fiyatı geliştirici belirler. Ücretsiz seçilirse kullanılmaz.</span></label>
              <label className="grid gap-2 text-sm font-semibold">Uygulama içi satın alma<select name="inAppPurchases" className={fieldClass}><option>Hayır</option><option>Evet</option></select></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Yayın bölgeleri<input name="regions" required defaultValue="Tüm ülkeler" className={fieldClass} /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kullanıcıya faydası<textarea name="reason" required className={areaClass} placeholder="Bu uygulama hangi ihtiyacı çözüyor?" /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Öne çıkan özellikler<textarea name="highlights" className={areaClass} placeholder="Öne çıkan özellikleri kısa maddelerle yaz." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Telif ve yasal şartlar<input name="copyright" required className={fieldClass} placeholder="Telif hakkı ve lisans bilgileri" /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Gizlilik ve kullanım şartları özeti<textarea name="privacy" required className={areaClass} placeholder="Kullanıcı verilerinin nasıl işlendiğini ve temel şartları açıkla." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Yasal kullanım koşulları<textarea name="legalTerms" required className={areaClass} placeholder="Uygulamanın yasal kullanım koşulları." /></label>
              <div className="sm:col-span-2 rounded-2xl border border-[#dce3ed] bg-[#f7faff] p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-sm font-bold">Uygulama ekran görüntüleri</p><p className="mt-1 text-sm font-normal leading-6 text-[#718096]">Mağaza sayfasında uygulamanı tanıtacak gerçek ekranları ekle.</p></div><span className="rounded-full border border-[#dce3ed] bg-white px-3 py-1 text-xs font-bold text-[#536178]">Zorunlu · 3–14 görsel</span></div>
                <label className="mt-4 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-[#b8c8dd] bg-white px-5 py-6 text-center transition hover:border-[#0067c0]"><FileUp className="size-6 text-[#0067c0]" aria-hidden="true"/><span className="mt-2 text-sm font-bold">Ekran görüntülerini seç</span><span className="mt-1 text-xs font-normal leading-5 text-[#718096]">PNG, JPG veya WebP · dosya başına en fazla 8 MB</span><input name="screenshotFiles" type="file" multiple required accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp" className="mt-3 max-w-full text-sm" /></label>
                <label className="mt-4 grid gap-2 text-sm font-semibold">Ekran görüntüsü açıklaması <span className="text-xs font-normal text-[#718096]">Görüntülerde nelerin gösterildiğini ve uygulamanın hangi özelliklerini tanıttığını açıkla.</span><textarea name="screenshotsDescription" required minLength={10} maxLength={1200} className={areaClass} placeholder="Örn. Ana ekran, görev listesi ve hatırlatıcı ayarlarını gösteren ekranlar…" /></label>
              </div>
              <fieldset className="grid gap-3 sm:col-span-2"><legend className="mb-2 text-sm font-semibold">Sertifikasyon sonrası yayın tercihi</legend>
                {([['immediate', 'Onaylanır onaylanmaz doğrudan yayınla'], ['scheduled', 'Belirlediğim tarihte otomatik yayınla'], ['after_certification', 'Sertifikasyonu geçince ben yayınlayacağım']] as const).map(([value, label]) => <label key={value} className="flex items-center gap-3 rounded-xl border border-[#dce3ed] px-4 py-3 text-sm"><input type="radio" name="publishMode" value={value} checked={publishMode === value} onChange={() => setPublishMode(value)} className="size-4 accent-[#0067c0]" />{label}</label>)}
                {publishMode === 'scheduled' && <label className="grid gap-2 text-sm font-semibold">Yayın tarihi ve saati<input name="scheduledPublishAt" type="datetime-local" required className={fieldClass} /></label>}
              </fieldset>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
            <button disabled={pending || !verified || !apps.length || !allowSubmissions || !selected?.packageSignatureVerified || !hasAccessKey} className="h-12 rounded-xl bg-[#0067c0] px-5 font-bold text-white transition hover:bg-[#1258bd] disabled:cursor-not-allowed disabled:opacity-50">{pending ? 'Gönderiliyor…' : 'İncelemeye gönder'} <Check className="ml-2 inline size-4" /></button>
          </form>}
          {notice && step === 'add' && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        </div>
      </section>
      <aside className="rounded-[1.75rem] bg-[#172033] p-6 text-white sm:p-7"><div className="flex size-12 items-center justify-center rounded-2xl bg-white/10 text-[#9fc4ff]"><ShieldCheck /></div><h2 className="mt-5 text-xl font-bold">Güvenli yayın süreci</h2><p className="mt-2 text-sm leading-6 text-white/65">Her başvuru, mağazamızda yayınlanmadan önce ekip tarafından incelenir.</p><ol className="mt-7 grid gap-5">{[['01', 'Otomatik kontrol', 'ZIP yapısı ve BANPAN TXT Meta Verifier otomatik doğrulanır.'], ['02', 'Yönetici sertifikasyonu', 'Paket ve ekran görüntüleri yönetici hesabında incelenir.'], ['03', 'Yayınlama', 'Doğrudan, zamanlanmış veya sertifikasyondan sonra sen yayınlarsın.']].map(([number, title, description]) => <li className="flex gap-3" key={number}><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-[#9fc4ff]">{number}</span><span><b className="block text-sm">{title}</b><small className="mt-1 block leading-5 text-white/55">{description}</small></span></li>)}</ol><div className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/55">Paketin SHA-256 özeti tarayıcıda hesaplanır; Ed25519 imzası sunucuda geliştirici açık anahtarıyla doğrulanır. Özel anahtar ve parola sunucuya gönderilmez.</div></aside>
    </div>
  </div>
}
