'use client'

import { buyCrexProduct, submitCrexProduct } from '@/app/actions/crex'
import { upload } from '@vercel/blob/client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { Coins, Download, Image as ImageIcon, Type } from 'lucide-react'

type ShopProduct = {
  id: string
  ownerId: string
  name: string
  description: string
  productType: 'font' | 'image'
  previewUrl: string | null
  price: number
}

type CrexShopProps = {
  products: ShopProduct[]
  ownedProductIds: string[]
  balance: number
  userId: string
  cardEnabled: boolean
  adsEnabled: boolean
}

function safeSegment(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, '')
}

async function uploadCrexAsset(file: File, userId: string, category: 'font' | 'image' | 'preview', onProgress: (percentage: number) => void) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  return upload(`crex/${safeSegment(userId)}/${category}/${crypto.randomUUID()}-${safeName}`, file, {
    access: 'public',
    handleUploadUrl: '/api/fonts/upload',
    clientPayload: category,
    contentType: file.type || 'application/octet-stream',
    multipart: file.size > 4.5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}

export function CrexShop({ products, ownedProductIds, balance: startingBalance, userId, cardEnabled, adsEnabled }: CrexShopProps) {
  const router = useRouter()
  const [balance, setBalance] = useState(startingBalance)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)
  const [pending, startTransition] = useTransition()
  const [productType, setProductType] = useState<'font' | 'image'>('font')
  const [owned, setOwned] = useState(() => new Set(ownedProductIds))

  function purchase(productId: string) {
    setStatus('')
    setError('')
    startTransition(async () => {
      try {
        const result = await buyCrexProduct(productId)
        setBalance(result.balance)
        setOwned((current) => new Set(current).add(productId))
        setStatus('Satın alma tamamlandı. Ürünü artık hesabından indirebilirsin.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Satın alma tamamlanamadı.')
      }
    })
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setStatus('')
    setError('')
    const form = event.currentTarget
    const data = new FormData(form)
    const asset = data.get('asset')
    const preview = data.get('preview')
    if (!(asset instanceof File) || asset.size === 0) {
      setError(productType === 'font' ? 'Satışa sunacağın yazı tipi dosyasını seç.' : 'Satışa sunacağın görsel dosyasını seç.')
      return
    }
    setUploadProgress(0)
    try {
      const uploadedAsset = await uploadCrexAsset(asset, userId, productType, setUploadProgress)
      let previewUrl = ''
      if (preview instanceof File && preview.size > 0) {
        const uploadedPreview = await uploadCrexAsset(preview, userId, 'preview', setUploadProgress)
        previewUrl = uploadedPreview.url
      }
      const submission = new FormData()
      submission.set('productType', productType)
      submission.set('name', String(data.get('name') ?? ''))
      submission.set('description', String(data.get('description') ?? ''))
      submission.set('price', String(data.get('price') ?? ''))
      submission.set('fileUrl', uploadedAsset.url)
      submission.set('previewUrl', previewUrl)
      await submitCrexProduct(submission)
      setStatus('Ürün incelemeye gönderildi. Yönetici onayından sonra Crex mağazasında görünür.')
      form.reset()
      router.refresh()
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : ''
      setError(/401|unauthorized|unauthenticated/i.test(message)
        ? 'Oturum doğrulanamadı (401). Yeniden giriş yapıp dosyayı tekrar yükle.'
        : message || 'Yükleme tamamlanamadı. Dosya biçimini ve boyutunu kontrol edip tekrar dene.')
    } finally {
      setUploadProgress(null)
    }
  }

  const assetAccept = productType === 'font' ? '.otf,.ttf,.woff,.woff2' : '.jpg,.jpeg,.png,.webp'
  const typeLabel = productType === 'font' ? 'Yazı tipi' : 'Görsel'

  return (
    <main className="min-h-screen bg-[#0c0e12] text-white">
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · CREX</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Tasarım pazarı</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">Yazı tiplerini ve özgün görselleri Crex puanlarıyla keşfet, satın al ve indir.</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-cyan-200/20 bg-cyan-200/10 px-4 py-2.5 text-sm font-bold text-cyan-100">
              <Coins aria-hidden="true" className="size-4" /> {balance.toLocaleString('tr-TR')} Crex
            </div>
            <Link href="/crex/hesap" className="rounded-full border border-cyan-200/30 bg-cyan-200/10 px-4 py-2.5 text-sm font-bold text-cyan-100 transition hover:bg-cyan-200/20">Crex hesap merkezim</Link>
            <Link href="/advertise" className="rounded-full border border-white/15 px-4 py-2.5 text-sm font-bold text-zinc-200 transition hover:border-cyan-200/40 hover:text-cyan-100">Reklam ver</Link>
          </div>
        </header>

        {status && <p role="status" className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3 text-sm text-emerald-100">{status}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-400/30 bg-rose-400/10 px-4 py-3 text-sm text-rose-100">{error}</p>}

        <section className="mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Onaylı ürünler</p>
              <h2 className="mt-2 text-2xl font-black">Crex mağazası</h2>
            </div>
            <p className="text-sm text-zinc-400">{products.length} ürün</p>
          </div>
          {products.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#15181e] p-8 text-center text-sm text-zinc-400">Henüz satışta ürün yok. İlk tasarımını mağazaya ekleyebilirsin.</div>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {products.map((product) => {
                const isOwner = product.ownerId === userId
                const canDownload = isOwner || owned.has(product.id)
                const isFont = product.productType === 'font'
                return (
                  <article key={product.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#15181e]">
                    <div className="relative flex h-44 items-center justify-center overflow-hidden bg-[#20252d]">
                      {product.previewUrl ? <img src={product.previewUrl} alt={`${product.name} ürün önizlemesi`} className="h-full w-full object-cover" /> : (
                        <div className="flex flex-col items-center gap-3 text-cyan-100">
                          {isFont ? <Type aria-hidden="true" className="size-10" /> : <ImageIcon aria-hidden="true" className="size-10" />}
                          <span className="text-sm font-semibold">{isFont ? 'Yazı tipi' : 'Görsel ürün'}</span>
                        </div>
                      )}
                      <span className="absolute left-3 top-3 rounded-full bg-[#0c0e12]/85 px-3 py-1 text-xs font-bold text-cyan-100">{isFont ? 'Yazı tipi' : 'Görsel'}</span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="text-lg font-bold">{product.name}</h3>
                        <span className="shrink-0 rounded-lg bg-cyan-200/10 px-2.5 py-1 text-sm font-bold text-cyan-100">{product.price} Crex</span>
                      </div>
                      <p className="mt-2 min-h-12 text-sm leading-6 text-zinc-400">{product.description}</p>
                      <div className="mt-4">
                        {canDownload ? (
                          <a href={`/api/crex/products/download?id=${encodeURIComponent(product.id)}`} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-cyan-200 px-4 py-2.5 text-sm font-bold text-[#101318] hover:bg-cyan-100">
                            <Download aria-hidden="true" className="size-4" /> {isOwner ? 'Ürünü indir' : 'Satın alındı · indir'}
                          </a>
                        ) : (
                          <button type="button" disabled={pending} onClick={() => purchase(product.id)} className="min-h-11 w-full rounded-xl bg-cyan-200 px-4 py-2.5 text-sm font-bold text-[#101318] hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60">
                            {pending ? 'İşleniyor…' : 'Crex ile satın al'}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <section className="mt-12 rounded-2xl border border-white/10 bg-[#15181e] p-5 sm:p-7">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Üretici alanı</p>
            <h2 className="mt-2 text-2xl font-black">Bir ürününü satışa çıkar</h2>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Dosya ve kapak görseli yükle, Crex fiyatını belirle. Ürün inceleme sonrası mağazada listelenir; satış puanları satıcıya aktarılır. Gönderim için doğrulanmış e-posta gerekir.</p>
          </div>
          <form onSubmit={submitProduct} className="mt-6 grid gap-4 md:grid-cols-2">
            <label className="grid gap-2 text-sm font-semibold text-zinc-200">Ürün türü
              <select value={productType} onChange={(event) => setProductType(event.target.value as 'font' | 'image')} className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white">
                <option value="font">Yazı tipi</option><option value="image">Görsel</option>
              </select>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-zinc-200">Ürün adı
              <input name="name" required minLength={2} maxLength={80} className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" placeholder={productType === 'font' ? 'Örn. Atlas Sans' : 'Örn. Gece manzarası'} />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-zinc-200 md:col-span-2">Açıklama
              <textarea name="description" required minLength={10} maxLength={1000} rows={3} className="rounded-xl border border-white/10 bg-[#0c0e12] px-3 py-2.5 text-white" placeholder="Ürünün kullanımını ve özelliklerini anlat." />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-zinc-200">{typeLabel} dosyası
              <input name="asset" type="file" required accept={assetAccept} className="min-h-11 rounded-xl border border-white/10 bg-[#0c0e12] p-2 text-sm text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-200 file:px-3 file:py-1.5 file:font-bold file:text-[#101318]" />
              <span className="text-xs font-normal text-zinc-500">{productType === 'font' ? 'OTF, TTF, WOFF veya WOFF2' : 'JPG, PNG veya WebP'}</span>
            </label>
            <label className="grid gap-2 text-sm font-semibold text-zinc-200">Kapak görseli <span className="text-xs font-normal text-zinc-500">İsteğe bağlı · JPG, PNG veya WebP</span>
              <input name="preview" type="file" accept=".jpg,.jpeg,.png,.webp" className="min-h-11 rounded-xl border border-white/10 bg-[#0c0e12] p-2 text-sm text-zinc-300 file:mr-3 file:rounded-lg file:border-0 file:bg-cyan-200 file:px-3 file:py-1.5 file:font-bold file:text-[#101318]" />
            </label>
            <label className="grid gap-2 text-sm font-semibold text-zinc-200">Fiyat · Crex
              <input name="price" type="number" required min={1} max={100000} step={1} className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" placeholder="120" />
            </label>
            {uploadProgress !== null && <p className="self-end text-sm text-cyan-100 md:col-span-2">Dosyalar yükleniyor… {uploadProgress}%</p>}
            <button type="submit" disabled={uploadProgress !== null} className="min-h-12 rounded-xl bg-cyan-200 px-5 py-3 text-sm font-black text-[#101318] hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-60 md:col-span-2">
              {uploadProgress !== null ? 'Yükleniyor…' : 'İncelemeye gönder'}
            </button>
          </form>
        </section>
        {(cardEnabled || adsEnabled) && <p className="mt-5 text-xs text-zinc-500">Crex puanları mağaza içi ürünler için kullanılır.</p>}
      </div>
    </main>
  )
}
