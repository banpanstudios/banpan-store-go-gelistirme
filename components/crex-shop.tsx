'use client'

import { useState, useTransition } from 'react'
import { upload } from '@vercel/blob/client'
import { buyFontWithCrex, submitCrexFont } from '@/app/actions/crex'

type ShopFont = { id: string; ownerId: string; name: string; description: string; fileUrl: string; price: number }

export function CrexShop({ fonts, balance, userId }: { fonts: ShopFont[]; balance: number; userId: string }) {
  const [fileUrl, setFileUrl] = useState('')
  const [status, setStatus] = useState('')
  const [pending, startTransition] = useTransition()

  async function uploadFont(file?: File) {
    if (!file) return
    if (!/\.(otf|ttf|woff2?)$/i.test(file.name) || file.size > 20 * 1024 * 1024) {
      setStatus('Yalnızca WOFF, WOFF2, OTF veya TTF dosyası (en fazla 20 MB) yüklenebilir.')
      return
    }
    setStatus('Yazı tipi yükleniyor…')
    try {
      const cleanId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
      const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
      const blob = await upload(`fonts/${cleanId}/${crypto.randomUUID()}-${cleanName}`, file, { access: 'public', handleUploadUrl: '/api/fonts/upload', contentType: file.type || 'application/octet-stream' })
      setFileUrl(blob.url)
      setStatus('Dosya yüklendi. Başvurunu gönderebilirsin.')
    } catch {
      setStatus('Dosya yüklenemedi. Tekrar dene.')
    }
  }

  function purchase(fontId: string) {
    startTransition(async () => {
      try {
        await buyFontWithCrex(fontId)
        setStatus('Yazı tipi Crex ile alındı.')
        window.location.reload()
      } catch (error) {
        setStatus(error instanceof Error ? error.message : 'Satın alma tamamlanamadı.')
      }
    })
  }

  return <main className="min-h-screen bg-[#f7f9fc] px-5 py-10 text-[#172033] sm:px-8"><div className="mx-auto max-w-6xl"><a href="/" className="text-sm font-bold text-[#1769e0]">← Mağazaya dön</a><header className="mt-6 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-bold uppercase tracking-[.15em] text-[#1769e0]">Crex mağazası</p><h1 className="mt-2 text-4xl font-black tracking-tight">Yazı tipleri</h1><p className="mt-2 max-w-2xl leading-7 text-[#607087]">Özgün yazı tiplerini keşfet, Crex puanlarınla satın al veya kendi tasarımını incelemeye gönder.</p></div><p className="rounded-2xl bg-[#172033] px-5 py-3 font-bold text-white">Bakiye: {balance} Crex</p></header>
      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{fonts.map((font) => <article key={font.id} className="rounded-2xl border border-[#e5e9f0] bg-white p-5"><p className="text-xs font-semibold text-[#1769e0]">{font.price} Crex</p><h2 className="mt-2 text-xl font-black">{font.name}</h2><p className="mt-2 min-h-12 text-sm leading-6 text-[#607087]">{font.description}</p><a href={font.fileUrl} target="_blank" rel="noreferrer" className="mt-4 inline-block text-sm font-bold text-[#1769e0] underline">Yazı tipi dosyasını görüntüle</a><button disabled={pending || font.ownerId === userId || balance < font.price} onClick={() => purchase(font.id)} className="mt-4 block w-full rounded-xl bg-[#1769e0] px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{font.ownerId === userId ? 'Senin yayınladığın' : balance < font.price ? 'Yeterli Crex yok' : 'Crex ile satın al'}</button></article>)}{fonts.length === 0 && <p className="rounded-2xl border border-dashed border-[#cbd4e1] bg-white p-6 text-sm text-[#607087] sm:col-span-2 lg:col-span-3">Henüz onaylanmış yazı tipi yok. İlk özgün yazı tipini gönderebilirsin.</p>}</section>
      <section className="mt-12 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-[#e5e9f0] sm:p-8"><h2 className="text-2xl font-black">Yazı tipini mağazaya gönder</h2><p className="mt-2 text-sm leading-6 text-[#607087]">Yayıncı fiyatı belirler. Güvenlik kontrolü için her gönderim yönetici onayına alınır.</p><form action={async (formData) => { if (!fileUrl) { setStatus('Önce yazı tipi dosyasını yükle.'); return } formData.set('fileUrl', fileUrl); try { await submitCrexFont(formData); setFileUrl(''); setStatus('Başvurun yönetici incelemesine gönderildi.'); window.location.reload() } catch (error) { setStatus(error instanceof Error ? error.message : 'Başvuru gönderilemedi.') } }} className="mt-5 grid gap-4 md:grid-cols-2"><label className="grid gap-2 text-sm font-semibold">Yazı tipi adı<input name="name" required minLength={2} maxLength={80} className="h-11 rounded-xl border border-[#dce2eb] px-3" /></label><label className="grid gap-2 text-sm font-semibold">Fiyat (Crex)<input name="price" type="number" required min={1} max={100000} step={1} className="h-11 rounded-xl border border-[#dce2eb] px-3" /></label><label className="grid gap-2 text-sm font-semibold md:col-span-2">Açıklama<textarea name="description" required minLength={10} maxLength={1000} rows={3} className="rounded-xl border border-[#dce2eb] p-3" /></label><label className="grid gap-2 text-sm font-semibold md:col-span-2">Yazı tipi dosyası (WOFF/WOFF2/OTF/TTF)<input required type="file" accept=".woff,.woff2,.otf,.ttf,font/*" onChange={(event) => void uploadFont(event.target.files?.[0])} className="rounded-xl border border-[#dce2eb] p-3 text-sm" /></label><button disabled={pending || !fileUrl} className="rounded-xl bg-[#172033] px-5 py-3 text-sm font-bold text-white disabled:opacity-50 md:col-span-2">İncelemeye gönder</button></form>{status && <p role="status" className="mt-4 text-sm font-semibold text-[#1769e0]">{status}</p>}</section>
    </div></main>
}
