import Link from 'next/link'
import { DeveloperForm } from '@/components/developer-form'

export default function DeveloperPage() {
  return (
    <main className="min-h-screen bg-[#f6f8f3] px-6 py-10 text-[#182018]">
      <div className="mx-auto flex max-w-6xl flex-col gap-10">
        <Link href="/sign-in" className="w-fit text-sm font-semibold text-[#527344]">← Geliştirici girişine dön</Link>
        <section className="grid gap-10 lg:grid-cols-[.85fr_1.15fr] lg:items-start">
          <div className="lg:sticky lg:top-10">
            <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#6e8f5d]">BANPAN Store Go</p>
            <h1 className="mt-4 max-w-xl text-4xl font-black tracking-tight sm:text-6xl">Geliştirici olarak aramıza katıl.</h1>
            <p className="mt-5 max-w-lg text-lg leading-8 text-[#667064]">Uygulamanı yayınla, yeni kullanıcılara ulaş ve Banpan ekosisteminde büyü.</p>
            <div className="mt-8 grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
              {['Kolay başvuru', 'Şeffaf planlar', 'Doğrudan destek'].map((item) => <div key={item} className="rounded-2xl border border-[#dce5d7] bg-white/70 px-4 py-3 font-semibold">{item}</div>)}
            </div>
          </div>
          <DeveloperForm />
        </section>
      </div>
    </main>
  )
}

export const metadata = { title: 'Geliştirici Başvurusu | BANPAN Store Go', description: 'BANPAN Store Go geliştirici başvuru formu.' }

function DeveloperForm() {
  return null
}

"""""" 
}}]}// malformed? need call error likely. stop. I'm constructing JSON bad. Use Write component and page separately. 
