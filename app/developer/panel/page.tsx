import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export default async function DeveloperPanelPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/developer/login')

  return (
    <main className="min-h-screen bg-[#f6f8f3] px-5 py-8 text-[#1d281d] sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#dce8d7] pb-6">
          <div><p className="text-sm font-bold uppercase tracking-[0.14em] text-[#547447]">BANPAN geliştirici merkezi</p><h1 className="mt-2 text-3xl font-black tracking-[-0.04em]">Geliştirici paneli</h1></div>
          <div className="flex items-center gap-3"><span className="text-sm text-[#667263]">{session.user.email}</span><Link href="/" className="rounded-xl bg-[#1d281d] px-4 py-2.5 text-sm font-bold text-white">Kullanıcı paneli</Link></div>
        </header>
        {session.user.emailVerified && <div role="status" className="mt-6 rounded-2xl border border-sky-200 bg-sky-50 px-5 py-4 text-sm font-semibold text-sky-900">Yönetici ayarları güncellendi: Hesabınız doğrulandı. Profilinizde mavi doğrulanmış rozeti gösteriliyor.</div>}<section className="mt-8 grid gap-5 md:grid-cols-3"><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Hesap durumu</p><p className="mt-3 text-2xl font-black text-[#547447]">Aktif</p></div><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Başvuru planı</p><p className="mt-3 text-2xl font-black">Değerlendirmede</p></div><div className="rounded-2xl border border-[#dce8d7] bg-white p-6"><p className="text-sm text-[#667263]">Sonraki adım</p><p className="mt-3 text-2xl font-black">Uygulama ekle</p></div></section>
        <section className="mt-8 rounded-[2rem] border border-[#dce8d7] bg-white p-7 sm:p-9"><h2 className="text-2xl font-bold">Geliştirici araçların</h2><p className="mt-2 max-w-2xl leading-7 text-[#667263]">Başvurunda kullandığın hesapla giriş yaptın. Uygulama bilgilerini hazırladığında kullanıcı panelindeki yayıncı merkezinden paketini yükleyebilirsin.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/" className="rounded-xl bg-[#6b8f5b] px-5 py-3 text-sm font-bold text-white">Uygulamalarımı yönet</Link><Link href="/developer" className="rounded-xl border border-[#cbdcc5] px-5 py-3 text-sm font-bold text-[#547447]">Başvuru bilgilerini gör</Link></div></section>
      </div>
    </main>
  )
}
