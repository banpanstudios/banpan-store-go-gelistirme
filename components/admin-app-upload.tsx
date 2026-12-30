'use client'

import { adminCreatePublishedApp } from '@/app/actions/admin'
import { uploadPresigned } from '@vercel/blob/client'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { CheckCircle2, FileUp, PackagePlus, ShieldAlert } from 'lucide-react'
import { RingLoader } from '@/components/ring-loader'

const categories = ['Oyun', 'Üretkenlik', 'Tasarım', 'İletişim', 'İş', 'Eğitim', 'Finans', 'Sağlık', 'Fotoğraf', 'Video', 'Müzik', 'Spor', 'Alışveriş', 'Seyahat', 'Haberler', 'Hava durumu', 'Kitaplar', 'Çizim', 'Geliştirici araçları', 'Sosyal', 'Eğlence', 'Yaşam tarzı', 'Yapay zeka', 'Güvenlik', 'Diğer']

const inputClass = 'h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'
const areaClass = 'min-h-24 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-950 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

async function uploadAdminPackage(file: File, onProgress: (percentage: number) => void) {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  return uploadPresigned(`packages/admin/${crypto.randomUUID()}-${safeName}`, file, {
    access: 'private',
    handleUploadUrl: '/api/admin/apps/upload',
    contentType: file.type || 'application/octet-stream',
    multipart: file.size > 4.5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}

export function AdminAppUpload() {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [progress, setProgress] = useState<number | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get('package')
    let packageUrl = ''
    if (file instanceof File && file.size > 0) {
      if (!/\.(msix|zip)$/i.test(file.name)) {
        setError('Yalnızca MSIX veya ZIP paketleri yüklenebilir.')
        return
      }
      if (file.size > 250 * 1024 * 1024) {
        setError('Paket boyutu 250 MB altında olmalı.')
        return
      }
      setProgress(0)
      try {
        const blob = await uploadAdminPackage(file, setProgress)
        packageUrl = blob.url
      } catch (cause) {
        setProgress(null)
        setError(cause instanceof Error ? cause.message : 'Paket yüklenemedi.')
        return
      }
    }
    data.set('packageUrl', packageUrl)
    data.delete('package')
    startTransition(async () => {
      try {
        const result = await adminCreatePublishedApp(data)
        setNotice(`Uygulama doğrudan mağazaya yayınlandı. Mağaza adresi: /apps/${result.slug}`)
        form.reset()
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Uygulama yayınlanamadı.')
      } finally {
        setProgress(null)
      }
    })
  }

  const busy = pending || progress !== null

  return (
    <section id="admin-direct-upload" className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="admin-direct-upload-title">
      <header>
        <p className="text-xs font-bold uppercase tracking-[.16em] text-blue-700">Yönetici doğrudan yükleme</p>
        <h2 id="admin-direct-upload-title" className="mt-2 text-xl font-black">Mağazaya uygulama yükle</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-slate-600">Yönetici yüklemesi anında yayına alınır; geliştirici paket yükleme, Ed25519 imza ve inceleme adımlarına tabi değildir. Geliştiriciler ise paket yükleme, imzalama ve yayın incelemesi süreçlerinden geçmeye devam eder.</p>
      </header>

      <form onSubmit={handleSubmit} className="mt-5 grid gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-2" aria-busy={busy}>
        <label className="grid gap-1.5 text-sm font-semibold">Uygulama adı
          <input name="name" required minLength={2} maxLength={80} placeholder="Örn. BANPAN Notlar" className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">Kategori
          <select name="category" required defaultValue="Üretkenlik" className={inputClass}>
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">Sürüm
          <input name="version" required pattern="\d+\.\d+\.\d+([-.][A-Za-z0-9.-]+)?" defaultValue="1.0.0" placeholder="1.0.0" className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold">Güvenlik parolası
          <input type="password" name="securityPassword" required autoComplete="current-password" className={inputClass} />
        </label>
        <label className="grid gap-1.5 text-sm font-semibold md:col-span-2">Açıklama
          <textarea name="description" required minLength={10} maxLength={2000} rows={3} placeholder="Uygulamanın ne yaptığını anlat." className={areaClass} />
        </label>
        <label className="grid gap-2 text-sm font-semibold md:col-span-2">
          <span>Uygulama paketi <span className="font-normal text-slate-500">İsteğe bağlı · MSIX veya ZIP · en fazla 250 MB</span></span>
          <span className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center">
            <FileUp aria-hidden="true" className="size-6 text-blue-700" />
            <span className="mt-2 text-sm font-bold">Paket dosyası seç</span>
            <span className="mt-1 text-xs font-normal text-slate-500">Paket yüklenmezse uygulama yalnızca bilgi sayfasıyla listelenir.</span>
            <input name="package" type="file" accept=".msix,.zip,application/vnd.ms-appx,application/msix,application/zip,application/octet-stream" className="mt-3 max-w-full text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-[#087da8] file:px-3 file:py-2 file:text-white" />
          </span>
        </label>
        <div className="flex flex-wrap items-center gap-3 md:col-span-2">
          <button disabled={busy} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#087da8] px-5 text-sm font-bold text-white transition hover:bg-[#09698b] disabled:cursor-wait disabled:opacity-60">
            {busy ? <><RingLoader size={24} /> {progress !== null ? `Paket yükleniyor %${progress}` : 'Yayınlanıyor…'}</> : <><PackagePlus aria-hidden="true" className="size-4" /> Doğrudan yayınla</>}
          </button>
          <p className="flex items-center gap-2 text-xs leading-5 text-slate-500"><ShieldAlert aria-hidden="true" className="size-4 shrink-0" /> Yönetici yüklemesi mağaza etiketinde ayrıca gösterilir.</p>
        </div>
        {error ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800 md:col-span-2">{error}</p> : null}
        {notice ? <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900 md:col-span-2"><CheckCircle2 aria-hidden="true" className="size-4 shrink-0" /> {notice}</p> : null}
      </form>
    </section>
  )
}
