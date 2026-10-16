'use client'

import { useState } from 'react'

const plans = ['Bireysel — Ücretsiz', 'Bireysel — Pro', 'Kurum — Ekip']

export function DeveloperForm() {
  const [sent, setSent] = useState(false)

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const body = [`Ad Soyad: ${data.get('name')}`, `E-posta: ${data.get('email')}`, `Telefon: ${data.get('phone')}`, `Adres: ${data.get('address')}`, `Başvuru tipi: ${data.get('type')}`, `Plan: ${data.get('plan')}`, '', `Proje / mesaj: ${data.get('message')}`].join('\n')
    window.location.href = `mailto:info@banpansoftware.com?subject=${encodeURIComponent('BANPAN Store Go geliştirici başvurusu')}&body=${encodeURIComponent(body)}`
    setSent(true)
  }

  return <form onSubmit={submit} className="rounded-[2rem] border border-[#dce5d7] bg-white p-6 shadow-[0_24px_70px_-35px_rgba(40,70,40,.35)] sm:p-8">
    <div className="grid gap-5 sm:grid-cols-2">
      <label className="grid gap-2 text-sm font-semibold">Ad soyad<input name="name" required className="h-12 rounded-xl border px-4" placeholder="Adınız Soyadınız" /></label>
      <label className="grid gap-2 text-sm font-semibold">E-posta<input name="email" type="email" required className="h-12 rounded-xl border px-4" placeholder="siz@ornek.com" /></label>
      <label className="grid gap-2 text-sm font-semibold">Telefon numarası<input name="phone" type="tel" required className="h-12 rounded-xl border px-4" placeholder="05xx xxx xx xx" /></label>
      <label className="grid gap-2 text-sm font-semibold">Başvuru tipi<select name="type" className="h-12 rounded-xl border bg-white px-4"><option>Bireysel</option><option>Kurum</option></select></label>
      <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Adres<textarea name="address" required className="min-h-24 rounded-xl border px-4 py-3" placeholder="Şehir, ilçe ve açık adres" /></label>
      <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Ücretlendirme planı<select name="plan" className="h-12 rounded-xl border bg-white px-4">{plans.map((plan) => <option key={plan}>{plan}</option>)}</select></label>
      <label className="grid gap-2 text-sm font-semibold sm:col-span-2">Projeniz hakkında<textarea name="message" className="min-h-28 rounded-xl border px-4 py-3" placeholder="Uygulamanızı kısaca anlatın" /></label>
    </div>
    <button type="submit" className="mt-6 h-12 w-full rounded-xl bg-[#213320] font-bold text-white transition hover:bg-[#38563a]">Başvuruyu e-posta ile gönder</button>
    {sent && <p role="status" className="mt-3 text-center text-sm text-[#527344]">E-posta uygulamanız açıldı. Gönderimi tamamlamak için onaylayın.</p>}
  </form>
}

export { plans }

export function DeveloperFormPlaceholder() { return null }
