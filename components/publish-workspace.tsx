'use client'

import { createApp, submitPublishRequest } from '@/app/actions/apps'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { uploadPackageFile } from '@/components/package-upload'
import { ArrowLeft, ArrowUpRight, Check, FileUp, PackagePlus, ShieldCheck } from 'lucide-react'

type App = { id: string; name: string; description: string; status: string }
const categories = ['Üretkenlik', 'Tasarım', 'İletişim', 'İş', 'Eğitim', 'Finans', 'Sağlık', 'Fotoğraf', 'Video', 'Müzik', 'Oyun', 'Spor', 'Alışveriş', 'Seyahat', 'Geliştirici araçları', 'Yapay zeka', 'Diğer']
const fieldClass = 'h-12 w-full rounded-xl border border-[#dce3ed] bg-white px-4 text-sm outline-none transition placeholder:text-[#97a2b3] focus:border-[#1769e0] focus:ring-4 focus:ring-[#1769e0]/10'
const areaClass = 'min-h-28 w-full rounded-xl border border-[#dce3ed] bg-white px-4 py-3 text-sm outline-none transition placeholder:text-[#97a2b3] focus:border-[#1769e0] focus:ring-4 focus:ring-[#1769e0]/10'

export function PublishWorkspace({ apps, initialAppId, verified, userId, allowSubmissions }: { apps: App[]; initialAppId: string; verified: boolean; userId: string; allowSubmissions: boolean }) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState(initialAppId || apps.find((app) => app.status === 'draft')?.id || '')
  const [step, setStep] = useState<'add' | 'submit'>(initialAppId || apps.length ? 'submit' : 'add')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const selected = apps.find((app) => app.id === selectedId)

  async function addApplication(formData: FormData) {
    setError('')
    const version = String(formData.get('version') ?? '').trim()
    if (!/^\d+\.\d+\.\d+([-.][a-zA-Z0-9.-]+)?$/.test(version)) {
      setError('Sürüm biçimi geçersiz. Örnek: 1.2.3')
      return
    }
    setPending(true); setUploadProgress(0)
    try {
      const file = formData.get('package')
      if (!(file instanceof File) || file.size === 0) throw new Error('Yüklenecek uygulama paketini seç.')
      if (file.size > 250 * 1024 * 1024) throw new Error('Paket boyutu 250 MB altında olmalı.')
      if (!/\.(apk|exe|zip)$/i.test(file.name)) throw new Error('Sadece APK, EXE veya ZIP paketleri yüklenebilir.')
      const blob = await uploadPackageFile(file, userId, setUploadProgress)
      setUploadProgress(null)
      const appData = new FormData()
      for (const key of ['name', 'version', 'category', 'description']) {
        const value = formData.get(key)
        if (value) appData.set(key, value)
      }
      appData.set('packageUrl', blob.url)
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
      setError(/401|unauthorized|unauthenticated/i.test(message) ? 'Oturum doğrulanamadı (401). Yeniden giriş yapıp paketi tekrar yükle.' : message || 'Paket yüklenemedi. APK, EXE veya ZIP dosyası seçtiğini ve oturumunun açık olduğunu kontrol et.')
    } finally { setPending(false); setUploadProgress(null) }
  }

  async function sendApplication(formData: FormData) {
    setPending(true); setError('')
    try {
      const result = await submitPublishRequest(formData)
      if (!result.ok) {
        setError(result.error)
        return
      }
      setNotice(`Yayın başvurun alındı. Başvuru kimliğin: ${result.submissionId}. Bu kimliği destek görüşmelerinde kullan.`)
      router.refresh()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''
      setError(/401|unauthorized|unauthenticated/i.test(message)
        ? 'Paket yükleme oturumu doğrulanamadı (401). Hesabından çıkıp yeniden giriş yap, ardından tekrar dene.'
        : message || 'Paket yükleme başarısız oldu. Dosya biçimini ve boyutunu kontrol edip tekrar dene.')
    } finally { setPending(false) }
  }

  return <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
    <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold text-[#68768a] hover:text-[#1769e0]"><ArrowLeft className="size-4" /> Mağazaya dön</Link>
    <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section>
        <div className="inline-flex items-center gap-2 rounded-full bg-[#eaf2ff] px-3 py-1.5 text-xs font-bold text-[#1769e0]"><PackagePlus className="size-4" /> YAYINCI MERKEZİ</div>
        <h1 className="mt-4 max-w-3xl text-4xl font-black tracking-[-.055em] sm:text-5xl">Uygulamanı <span className="text-[#1769e0]">mağazaya taşı.</span></h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#66758b]">Uygulama bilgilerini ekle, paketini yükle ve inceleme için başvurunu gönder. Tüm adımlar artık tek bir sayfada.</p>
        {!verified && <div role="alert" className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">Yayınlama için doğrulanmış bir hesap gerekir. E-posta adresini doğruladıktan sonra bu sayfadan devam edebilirsin.</div>}
        {!allowSubmissions && <div role="status" className="mt-6 rounded-2xl border border-[#dce3ed] bg-[#eef2f7] p-4 text-sm leading-6 text-[#536178]">Yönetici yeni uygulama başvurularını geçici olarak duraklattı. Paket yükleme ve yayın başvurusu yeniden açılana kadar kullanılamıyor.</div>}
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
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kategori<select className={fieldClass} name="category">{categories.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kısa açıklama<textarea className={areaClass} name="description" required minLength={10} placeholder="Uygulaman ne işe yarıyor? En az 10 karakter." /></label>
              <label className="sm:col-span-2"><span className="mb-2 block text-sm font-semibold">Uygulama paketi</span><span className="flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-[#b8c8dd] bg-[#f7faff] px-5 py-8 text-center transition hover:border-[#1769e0]"><FileUp className="size-7 text-[#1769e0]" /><span className="mt-3 text-sm font-bold">APK, EXE veya ZIP dosyanı seç</span><span className="mt-1 text-xs text-[#7b8798]">Dosya boyutu en fazla 250 MB</span><input name="package" type="file" required accept=".apk,.exe,.zip,application/vnd.android.package-archive,application/octet-stream,application/zip" className="mt-4 max-w-full text-sm" /></span></label>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button disabled={pending || !verified || !allowSubmissions} className="h-12 rounded-xl bg-[#1769e0] px-5 font-bold text-white transition hover:bg-[#1258bd] disabled:cursor-not-allowed disabled:opacity-50">{pending ? uploadProgress === null ? 'Kaydediliyor…' : `Paket yükleniyor: %${uploadProgress}` : 'Uygulamayı ekle ve devam et'} <ArrowUpRight className="ml-2 inline size-4" /></button>
          </form> : <form action={sendApplication} className="grid gap-5">
            <div><h2 className="text-xl font-bold">Yayın başvurusu</h2><p className="mt-1 text-sm text-[#718096]">Mağaza ekibinin değerlendirmesi için bilgileri tamamla.</p></div>
            <label className="grid gap-2 text-sm font-semibold">Başvurulacak uygulama<select name="appId" required value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className={fieldClass}>{apps.map((app) => <option value={app.id} key={app.id}>{app.name} · {app.status === 'draft' ? 'Taslak' : app.status}</option>)}</select></label>
            {selected && <div className="rounded-xl bg-[#f5f8fc] p-4"><p className="font-bold">{selected.name}</p><p className="mt-1 text-sm leading-6 text-[#718096]">{selected.description}</p></div>}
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
              <label className="grid gap-2 text-sm font-semibold">Uygulama fiyatı (Crex)<input name="crexPrice" type="number" min="1" max="100000" step="1" defaultValue="10" className={fieldClass} /><span className="text-xs font-normal text-[#718096]">Fiyatı geliştirici belirler. Ücretsiz seçilirse kullanılmaz.</span></label>
              <label className="grid gap-2 text-sm font-semibold">Uygulama içi satın alma<select name="inAppPurchases" className={fieldClass}><option>Hayır</option><option>Evet</option></select></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Yayın bölgeleri<input name="regions" required defaultValue="Tüm ülkeler" className={fieldClass} /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Kullanıcıya faydası<textarea name="reason" required className={areaClass} placeholder="Bu uygulama hangi ihtiyacı çözüyor?" /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Öne çıkan özellikler<textarea name="highlights" className={areaClass} placeholder="Öne çıkan özellikleri kısa maddelerle yaz." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Telif ve yasal şartlar<input name="copyright" required className={fieldClass} placeholder="Telif hakkı ve lisans bilgileri" /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Gizlilik ve kullanım şartları özeti<textarea name="privacy" required className={areaClass} placeholder="Kullanıcı verilerinin nasıl işlendiğini ve temel şartları açıkla." /></label>
              <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Yasal kullanım koşulları<textarea name="legalTerms" required className={areaClass} placeholder="Uygulamanın yasal kullanım koşulları." /></label>
            </div>
            {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            {notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
            <button disabled={pending || !verified || !apps.length || !allowSubmissions} className="h-12 rounded-xl bg-[#1769e0] px-5 font-bold text-white transition hover:bg-[#1258bd] disabled:cursor-not-allowed disabled:opacity-50">{pending ? 'Gönderiliyor…' : 'İncelemeye gönder'} <Check className="ml-2 inline size-4" /></button>
          </form>}
          {notice && step === 'add' && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
        </div>
      </section>
      <aside className="rounded-[1.75rem] bg-[#172033] p-6 text-white sm:p-7"><div className="flex size-12 items-center justify-center rounded-2xl bg-white/10 text-[#9fc4ff]"><ShieldCheck /></div><h2 className="mt-5 text-xl font-bold">Güvenli yayın süreci</h2><p className="mt-2 text-sm leading-6 text-white/65">Her başvuru, mağazamızda yayınlanmadan önce ekip tarafından incelenir.</p><ol className="mt-7 grid gap-5">{[['01', 'Bilgileri tamamla', 'Uygulama detaylarını ve paketini ekle.'], ['02', 'İncelemeye gönder', 'Güvenlik ve içerik bilgilerini paylaş.'], ['03', 'Durumu takip et', 'Uygulamalarım bölümünden güncellemeleri gör.']].map(([number, title, description]) => <li className="flex gap-3" key={number}><span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-bold text-[#9fc4ff]">{number}</span><span><b className="block text-sm">{title}</b><small className="mt-1 block leading-5 text-white/55">{description}</small></span></li>)}</ol><div className="mt-8 border-t border-white/10 pt-5 text-xs leading-5 text-white/55">Dosya paketleri güvenli biçimde saklanır ve mağaza şartlarına göre incelenir.</div></aside>
    </div>
  </div>
}
