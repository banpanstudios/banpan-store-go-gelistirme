'use client'

import { createStoreUpdate, publishStoreUpdate, rejectStoreUpdate } from '@/app/actions/admin'
import { uploadStoreUpdatePackage } from '@/components/admin-update-upload'
import { RingLoader } from '@/components/ring-loader'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Check, FileUp, PackageCheck, Upload } from 'lucide-react'

type UpdateRow = {
  id: string
  version: string
  title: string
  releaseNotes: string
  packageFileName: string
  packageFormat: string
  status: string
  rejectionReason: string | null
  createdAt: Date
  publishedAt: Date | null
}

const inputClass = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-200'
const areaClass = 'min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-950 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-200'

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className={inputClass} /></label>
}

function statusLabel(status: string) {
  if (status === 'certification') return 'Yönetici sertifikasyonu bekliyor'
  if (status === 'published') return 'Yayımlandı'
  if (status === 'rejected') return 'Reddedildi'
  return 'Ön işlem'
}

export function AdminUpdateManager({ updates }: { updates: UpdateRow[] }) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function addUpdate(formData: FormData, form: HTMLFormElement) {
    setError('')
    setNotice('')
    const file = formData.get('package')
    if (!(file instanceof File) || file.size === 0) {
      setError('MSIX veya PWA ZIP paketini seç.')
      return
    }
    if (file.size > 250 * 1024 * 1024) {
      setError('Paket boyutu 250 MB altında olmalı.')
      return
    }
    if (!/\.(msix|zip)$/i.test(file.name)) {
      setError('Yalnızca MSIX veya PWA ZIP paketleri kabul edilir.')
      return
    }
    const metadata = {
      version: String(formData.get('version') ?? '').trim(),
      title: String(formData.get('title') ?? '').trim(),
      releaseNotes: String(formData.get('releaseNotes') ?? '').trim(),
    }
    setPending(true)
    setProgress(0)
    try {
      const blob = await uploadStoreUpdatePackage(file, metadata, setProgress)
      const submission = new FormData()
      submission.set('version', metadata.version)
      submission.set('title', metadata.title)
      submission.set('releaseNotes', metadata.releaseNotes)
      submission.set('packageUrl', blob.url)
      submission.set('packageFileName', file.name)
      submission.set('securityPassword', String(formData.get('securityPassword') ?? ''))
      await createStoreUpdate(submission)
      form.reset()
      setNotice('Ön işlem başarılı. Güncelleme sertifikasyon kuyruğuna alındı; kullanıcılara henüz gösterilmiyor.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Güncelleme yüklenemedi.')
    } finally {
      setPending(false)
      setProgress(null)
    }
  }

  async function runReview(action: typeof publishStoreUpdate | typeof rejectStoreUpdate, id: string, event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setNotice('')
    try {
      await action(id, new FormData(event.currentTarget))
      setNotice(action === publishStoreUpdate ? 'Güncelleme sertifikalandı ve yayımlandı.' : 'Güncelleme reddedildi; gerekçe kaydedildi.')
      router.refresh()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'İşlem tamamlanamadı.')
    } finally {
      setPending(false)
    }
  }

  return <section id="admin-updates" className="admin-release-manager mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="release-manager-title">
    <header><p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">MSIX · PWA</p><h2 id="release-manager-title" className="mt-2 text-xl font-black">Mağaza güncellemeleri</h2><p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">Paket önce sistem tarafından biçim ve içerik açısından denetlenir; ardından yönetici sertifikalandırıp yayımlar. Kök dizinde storego-verification.txt bulunmalı ve içinde 175069 yazmalıdır. Kullanıcılar yalnızca yayımlanan sürümü görür.</p></header>
    <form onSubmit={(event) => { event.preventDefault(); void addUpdate(new FormData(event.currentTarget), event.currentTarget) }} className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2" aria-busy={pending}>
      <label className="grid gap-1.5 text-sm font-semibold">Sürüm<input name="version" required pattern="\d+\.\d+\.\d+([-.][A-Za-z0-9.-]+)?" placeholder="1.2.3" className={inputClass} /></label>
      <label className="grid gap-1.5 text-sm font-semibold">Başlık<input name="title" required minLength={2} maxLength={120} placeholder="Güvenlik ve kararlılık güncellemesi" className={inputClass} /></label>
      <label className="grid gap-1.5 text-sm font-semibold md:col-span-2">Sürüm notları<textarea name="releaseNotes" required minLength={10} maxLength={2000} rows={3} className={areaClass} placeholder="Bu sürümde neler değişti?" /></label>
      <label className="grid gap-2 text-sm font-semibold md:col-span-2"><span>Güncelleme paketi</span><span className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-[#0e0c13] px-4 py-6 text-center text-slate-100"><FileUp aria-hidden="true" className="size-6 text-[#58c8f4]" /><span className="mt-2 text-sm font-bold text-slate-100">MSIX veya PWA ZIP seç</span><span className="mt-1 text-xs font-normal text-slate-400">PWA ZIP: index.html, web manifest ve service worker · En fazla 250 MB</span><input name="package" type="file" required accept=".msix,.zip,application/vnd.ms-appx,application/msix,application/zip,application/octet-stream" className="mt-3 max-w-full text-sm text-slate-100 file:mr-3 file:rounded-lg file:border-0 file:bg-[#343434] file:px-3 file:py-2 file:text-[#f4f4f5]" /></span></label>
      <SecurityPassword />
      <button disabled={pending} aria-busy={pending} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#087da8] px-4 text-sm font-bold text-white transition hover:bg-[#09698b] disabled:cursor-wait disabled:opacity-60 md:self-end">{pending ? <><RingLoader size={26} /> {progress === null ? 'Ön işlem yapılıyor…' : `Paket yükleniyor %${progress}`}</> : <><Upload aria-hidden="true" className="size-4" /> Yükle ve sertifikasyona gönder</>}</button>
      {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 md:col-span-2">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 md:col-span-2">{notice}</p>}
    </form>
    <div className="mt-6 grid gap-3">
      {updates.length === 0 ? <p className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-500">Henüz sürüm paketi yok.</p> : updates.map((update) => <article key={update.id} className="rounded-2xl border border-slate-200 p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-extrabold">{update.title} <span className="font-mono text-sm text-slate-500">v{update.version}</span></h3><p className="mt-1 text-sm leading-6 text-slate-600">{update.releaseNotes}</p><p className="mt-2 text-xs text-slate-500">{update.packageFormat} · {update.packageFileName} · {new Date(update.createdAt).toLocaleDateString('tr-TR')}</p>{update.status !== 'published' && <a href={`/api/admin/packages/updates/${update.id}/download`} className="mt-2 inline-flex text-sm font-bold text-blue-700 underline">Paketi indir</a>}</div><span className={`rounded-full px-3 py-1 text-xs font-bold ${update.status === 'published' ? 'bg-emerald-50 text-emerald-800' : update.status === 'rejected' ? 'bg-rose-50 text-rose-800' : 'bg-amber-50 text-amber-900'}`}>{statusLabel(update.status)}</span></div>
        {update.rejectionReason && <p className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-900"><strong>Ret gerekçesi:</strong> {update.rejectionReason}</p>}
        {update.status === 'certification' && <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 lg:grid-cols-2">
          <form onSubmit={(event) => void runReview(publishStoreUpdate, update.id, event)} className="flex flex-wrap items-end gap-3"><SecurityPassword /><button disabled={pending} className="inline-flex h-10 items-center gap-2 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white disabled:opacity-50"><Check aria-hidden="true" className="size-4" /> Sertifikala ve yayımla</button></form>
          <form onSubmit={(event) => void runReview(rejectStoreUpdate, update.id, event)} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end"><label className="grid gap-1 text-xs font-semibold text-slate-500">Ret gerekçesi<textarea name="reason" required minLength={10} maxLength={1000} rows={2} className={areaClass} placeholder="Kullanıcıya gösterilecek açıklama" /></label><div className="flex flex-wrap items-end gap-2"><SecurityPassword /><button disabled={pending} className="h-10 rounded-xl border border-rose-200 px-4 text-sm font-bold text-rose-700 disabled:opacity-50">Reddet</button></div></form>
        </div>}
      </article>)}
    </div>
    <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-slate-500"><PackageCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" /> Ön işlem yalnızca paket yapısını ve bütünlüğünü doğrular; MSIX sertifikası ve yazılım içeriği için insan incelemesinin yerini almaz.</p>
  </section>
}
