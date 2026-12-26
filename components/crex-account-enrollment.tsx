import { registerCrexAccount } from '@/app/actions/crex'
import type { CrexContactDetails } from '@/lib/crex-account'

export function CrexAccountEnrollment({ contactDetails }: { contactDetails: CrexContactDetails }) {
  return (
    <section className="mt-6 rounded-2xl border border-[#27475a] bg-[#101b24] p-5 sm:p-7" aria-labelledby="crex-enrollment-title">
      <p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Crex hesabı gerekli</p>
      <h3 id="crex-enrollment-title" className="mt-2 text-xl font-black text-white">Crex puanlarını etkinleştir</h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-300">Crex puanı kazanmak ve harcamak için bu bilgileri tamamla. Telefon ile ülke ve bölge, Crex kullanılabilirliğini belirlemek için gereklidir. Bilgilerin hesabına özel kalır; sokak ve kapı numarası ekleme.</p>
      <form action={registerCrexAccount} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-sm font-semibold text-zinc-100">Telefon numarası<input name="phone" required type="tel" autoComplete="tel" minLength={6} maxLength={40} pattern="[+()0-9 .-]{6,40}" defaultValue={contactDetails?.phone ?? ''} placeholder="+90 5xx xxx xx xx" className="h-11 rounded-xl border border-white/15 bg-[#090e13] px-3 font-normal text-white outline-none focus-visible:ring-2 focus-visible:ring-[#8ce1ff]" /></label>
        <label className="grid gap-2 text-sm font-semibold text-zinc-100">Ülke<input name="country" required autoComplete="country-name" minLength={2} maxLength={100} defaultValue={contactDetails?.country ?? ''} placeholder="Türkiye" className="h-11 rounded-xl border border-white/15 bg-[#090e13] px-3 font-normal text-white outline-none focus-visible:ring-2 focus-visible:ring-[#8ce1ff]" /></label>
        <label className="grid gap-2 text-sm font-semibold text-zinc-100">Şehir / bölge<input name="city" required autoComplete="address-level2" minLength={2} maxLength={100} defaultValue={contactDetails?.city ?? ''} placeholder="İl veya bölge" className="h-11 rounded-xl border border-white/15 bg-[#090e13] px-3 font-normal text-white outline-none focus-visible:ring-2 focus-visible:ring-[#8ce1ff]" /></label>
        <label className="grid gap-2 text-sm font-semibold text-zinc-100">Adres bölgesi<input name="addressLine" required autoComplete="address-line1" minLength={2} maxLength={180} defaultValue={contactDetails?.addressLine ?? ''} placeholder="Mahalle veya ilçe; kapı numarası değil" className="h-11 rounded-xl border border-white/15 bg-[#090e13] px-3 font-normal text-white outline-none focus-visible:ring-2 focus-visible:ring-[#8ce1ff]" /></label>
        <button className="min-h-11 rounded-xl bg-[#8ce1ff] px-5 py-3 text-sm font-black text-[#08121a] transition hover:bg-white sm:col-span-2">Crex hesabı aç</button>
      </form>
    </section>
  )
}
