'use client'

import Link from 'next/link'
import { FormEvent, useState } from 'react'
import { ArrowLeft, Check, Code2, Send } from 'lucide-react'

const plans = [
  { name: 'Bireysel', price: 'Ücretsiz', description: 'Bağımsız geliştiriciler ve yeni başlayanlar için.', features: ['Ücretsiz başvuru', 'Topluluk görünürlüğü', 'Proje yayınlama rehberi'] },
  { name: 'Kurum', price: 'Özel teklif', description: 'Ekipler ve kurumsal iş ortakları için.', features: ['Kurumsal profil', 'Öncelikli değerlendirme', 'Özel iş ortaklığı desteği'] },
]

export default function DeveloperPage() {
  const [sent, setSent] = useState(false)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const subject = encodeURIComponent(`BANPAN Store Go geliştirici başvurusu - ${data.get('fullName')}`)
    const body = encodeURIComponent([
      `Ad Soyad: ${data.get('fullName')}`,
      `E-posta: ${data.get('email')}`,
      `Telefon: ${data.get('phone')}`,
      `Başvuru tipi: ${data.get('type')}`,
      `Adres: ${data.get('address')}`,
      `Plan: ${data.get('plan')}`,
      '',
      `Proje / deneyim: ${data.get('experience')}`,
    ].join('\n'))
    window.location.href = `mailto:info@banpansoftware.com?subject=${subject}&body=${body}`
    setSent(true)
  }

  return (
    <main className="min-h-screen bg-[#f6f8f3] px-5 py-8 text-[#1d281d] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center gap-4"><Link href="/sign-in" className="inline-flex items-center gap-2 text-sm font-semibold text-[#547447] transition hover:text-[#1d281d]"><ArrowLeft data-icon="inline-start" /> Giriş ekranına dön</Link><Link href="/developer/login" className="text-sm font-bold text-[#547447] hover:text-[#1d281d]">Geliştirici girişi →</Link></div>
        <section className="mt-8 grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div className="lg:sticky lg:top-8">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#cfe0c8] bg-white/70 px-3 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[#547447]"><Code2 data-icon="inline-start" /> Geliştirici programı</div>
            <h1 className="max-w-xl text-4xl font-black tracking-[-0.05em] sm:text-6xl">Üret, paylaş, <span className="text-[#6b8f5b]">büyüt.</span></h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-[#667263]">BANPAN Store Go&apos;da yer almak isteyen geliştiriciler için başvuru formu. Bilgilerini gönder, ekibimiz seninle iletişime geçsin.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {['Başvurunu gönder', 'Planını seç', 'Ekibimizden haber al'].map((step, index) => <div key={step} className="flex items-center gap-3 rounded-2xl border border-[#dce8d7] bg-white/70 p-4"><span className="flex size-8 items-center justify-center rounded-full bg-[#e4f0df] text-sm font-bold text-[#547447]">0{index + 1}</span><span className="text-sm font-semibold">{step}</span></div>)}
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {plans.map((plan) => <div key={plan.name} className="rounded-2xl border border-[#dce8d7] bg-white/80 p-5"><div className="flex items-center justify-between gap-3"><h2 className="font-bold">{plan.name}</h2><span className="text-sm font-bold text-[#547447]">{plan.price}</span></div><p className="mt-2 text-sm leading-6 text-[#667263]">{plan.description}</p><ul className="mt-4 grid gap-2 text-sm text-[#536151]">{plan.features.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 size-4 text-[#6b8f5b]" />{feature}</li>)}</ul></div>)}
            </div>
          </div>
          <div className="rounded-[2rem] border border-[#dce8d7] bg-white p-6 shadow-[0_24px_70px_-40px_rgba(38,70,36,0.45)] sm:p-9">
            {sent ? <div className="flex min-h-[520px] flex-col items-center justify-center text-center"><div className="flex size-16 items-center justify-center rounded-full bg-[#e4f0df] text-[#547447]"><Check /></div><h2 className="mt-5 text-2xl font-bold">Başvuru hazırlandı</h2><p className="mt-2 max-w-sm text-muted-foreground">E-posta uygulaman açıldı. Gönder butonuna basarak başvurunu info@banpansoftware.com adresine iletebilirsin.</p><Link href="/sign-in" className="mt-7 rounded-xl bg-[#1d281d] px-5 py-3 text-sm font-bold text-white">Girişe dön</Link></div> : <form onSubmit={submit} className="flex flex-col gap-5"><div><p className="text-sm font-bold uppercase tracking-[0.12em] text-[#547447]">Geliştirici başvurusu</p><h2 className="mt-2 text-2xl font-bold tracking-tight">Bilgilerini bırak</h2><p className="mt-1 text-sm text-muted-foreground">Form, ücretsiz olarak e-posta uygulaman üzerinden gönderilir.</p></div><div className="grid gap-5 sm:grid-cols-2"><label className="grid gap-2 text-sm font-semibold">Ad soyad<input name="fullName" required className="h-11 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]" placeholder="Ada Lovelace" /></label><label className="grid gap-2 text-sm font-semibold">E-posta<input name="email" type="email" required className="h-11 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]" placeholder="siz@ornek.com" /></label><label className="grid gap-2 text-sm font-semibold">Telefon numarası<input name="phone" type="tel" required className="h-11 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]" placeholder="+90 5xx xxx xx xx" /></label><label className="grid gap-2 text-sm font-semibold">Başvuru tipi<select name="type" defaultValue="Bireysel" className="h-11 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]"><option>Bireysel</option><option>Kurum</option></select></label><label className="grid gap-2 text-sm font-semibold sm:col-span-2">Adres<textarea name="address" required className="min-h-24 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 py-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]" placeholder="Şehir, ilçe ve açık adres" /></label><label className="grid gap-2 text-sm font-semibold sm:col-span-2">Ücretlendirme planı<select name="plan" defaultValue="Bireysel — Ücretsiz" className="h-11 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]"><option>Bireysel — Ücretsiz</option><option>Kurum — Özel teklif</option></select></label><label className="grid gap-2 text-sm font-semibold sm:col-span-2">Proje / deneyim<textarea name="experience" required className="min-h-28 rounded-xl border border-[#dce8d7] bg-[#fbfdf9] px-3 py-3 font-normal outline-none focus:ring-2 focus:ring-[#aac49f]" placeholder="Projenizi, deneyiminizi veya fikrinizi kısaca anlatın" /></label></div><button type="submit" className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#1d281d] px-5 text-sm font-bold text-white transition hover:bg-[#38563a]"><Send data-icon="inline-start" /> Başvuruyu e-posta ile hazırla</button><p className="text-xs leading-5 text-muted-foreground">Gönder butonu cihazındaki e-posta uygulamasını açar; bilgilerini kontrol edip iletimi tamamlayabilirsin.</p></form>}
          </div>
        </section>
      </div>
    </main>
  )
}
