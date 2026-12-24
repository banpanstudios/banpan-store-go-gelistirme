import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storeUpdates, userStoreUpdates } from '@/lib/db/schema'
import { desc, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { UserUpdateList } from '@/components/user-update-list'

export const metadata = { title: 'Güncellemeler | BANPAN Store Go', description: 'Yönetici tarafından yayımlanan MSIX ve PWA güncellemelerini incele ve hesabındaki durumunu takip et.' }

export default async function UpdatesPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/?restricted=1')
  if (!session.user.twoFactorEnabled) redirect('/two-factor/setup?next=%2Fupdates')

  const [releases, accountRecords] = await Promise.all([
    db.select({ id: storeUpdates.id, version: storeUpdates.version, title: storeUpdates.title, releaseNotes: storeUpdates.releaseNotes, packageFileName: storeUpdates.packageFileName, packageFormat: storeUpdates.packageFormat, publishedAt: storeUpdates.publishedAt }).from(storeUpdates).where(eq(storeUpdates.status, 'published')).orderBy(desc(storeUpdates.publishedAt)),
    db.select({ updateId: userStoreUpdates.updateId, requestedAt: userStoreUpdates.requestedAt, status: userStoreUpdates.status }).from(userStoreUpdates).where(eq(userStoreUpdates.userId, session.user.id)).orderBy(desc(userStoreUpdates.requestedAt)),
  ])

  return <main className="min-h-screen bg-[#0b0c10] px-5 py-8 text-[#f4f4f5] sm:px-8 sm:py-12"><div className="mx-auto max-w-5xl"><header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#292a31] pb-6"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go</p><h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Güncellemeler</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-[#a1a1aa]">Yayımlanmış paketleri gör, indirme isteğini başlat ve hesap geçmişinden durumunu izle.</p></div><Link href="/" className="rounded-xl border border-[#34353d] px-4 py-2.5 text-sm font-semibold text-[#d4d4d8] transition hover:bg-[#17181e]">Mağazaya dön</Link></header><section className="mt-6 rounded-2xl border border-[#126284] bg-[#0d2631] p-4 text-sm leading-6 text-[#d9f5ff]" role="note"><strong>Kurulum notu:</strong> Güncelleme isteği hesabına kaydedilir ve paket indirilir. Tarayıcı, Windows kurulumunu sessizce tamamlayamaz; MSIX/PWA kurulumunu cihazındaki onay ekranında bitir. Tahmini süre 2–5 dakikadır.</section><section className="mt-7"><UserUpdateList releases={releases} accountRecords={accountRecords} /></section><p className="mt-7 text-xs leading-5 text-[#777b85]">Hesap geçmişi yalnızca oturum açan kullanıcıya gösterilir. Yayımlama öncesi reddedilen paketler bu listede yer almaz.</p></div></main>
}
