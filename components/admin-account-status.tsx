import Link from 'next/link'
import { ArrowLeft, Clock3, ShieldAlert } from 'lucide-react'

type ModerationData = Awaited<ReturnType<typeof import('@/app/actions/admin').getAccountModerationData>>

export function AdminAccountStatus({ accounts, events }: ModerationData) {
  return (
    <main className="admin-console min-h-screen px-5 py-8 text-slate-100 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-6">
          <div>
            <p className="text-sm font-bold uppercase tracking-[.16em] text-blue-700">BANPAN Store Go · Yönetim</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Askıdaki ve kapatılan hesaplar</h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-600">Geçerli erişim durumu, yönetici gerekçesi ve son moderasyon hareketleri.</p>
          </div>
          <Link href="/admin" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-900 transition hover:-translate-y-0.5">
            <ArrowLeft aria-hidden="true" className="size-4" /> Yönetim merkezine dön
          </Link>
        </header>

        <section className="mt-7 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="current-restrictions-title">
          <div className="flex items-center gap-3">
            <span className="flex size-11 items-center justify-center rounded-2xl bg-rose-500/10 text-rose-300"><ShieldAlert aria-hidden="true" className="size-5" /></span>
            <div><h2 id="current-restrictions-title" className="text-xl font-black">Mevcut kısıtlamalar</h2><p className="mt-1 text-sm text-slate-600">{accounts.length} hesap erişimi kısıtlı</p></div>
          </div>
          {accounts.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">Askıda veya kapalı hesap bulunmuyor.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2">{accounts.map((account) => <article key={account.id} className="account-status-card rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><h3 className="truncate font-extrabold">{account.name}</h3><p className="mt-1 truncate text-sm text-slate-500">{account.email}</p></div><span className="rounded-full border border-rose-300/20 bg-rose-400/10 px-3 py-1 text-xs font-bold text-rose-200">{account.isClosed ? 'Kapatıldı' : 'Askıda'}</span></div>
            <p className="mt-4 text-xs font-bold uppercase tracking-[.12em] text-slate-500">Gerekçe</p><p className="mt-1 min-h-12 text-sm leading-6 text-slate-700">{account.banReason || 'Gerekçe kaydedilmemiş.'}</p>
            <p className="mt-4 inline-flex items-center gap-2 text-xs text-slate-500"><Clock3 aria-hidden="true" className="size-3.5" />Son güncelleme <time dateTime={account.updatedAt.toISOString()}>{new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(account.updatedAt)}</time></p>
          </article>)}</div>}
        </section>

        <section className="mt-7 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200" aria-labelledby="moderation-history-title">
          <div><h2 id="moderation-history-title" className="text-xl font-black">Yönetici işlem geçmişi</h2><p className="mt-1 text-sm text-slate-600">Son 200 durum değişikliği; hesap yeniden açılmış olsa da eski kayıtlar burada kalır.</p></div>
          {events.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">Henüz yeni bir moderasyon hareketi kaydedilmedi.</p> : <ol className="mt-5 grid gap-3">{events.map((event) => <li key={event.id} className="account-event-row rounded-2xl border border-slate-200 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-bold">{event.name ?? 'Silinmiş hesap'} <span className="font-normal text-slate-500">· {event.email ?? event.userId}</span></p><p className="mt-1 text-sm text-slate-500">{event.status === 'suspended' ? 'Askıya alındı' : event.status === 'closed' ? 'Kapatıldı' : 'Erişim kısıtlaması kaldırıldı'}</p></div><time className="text-xs text-slate-500" dateTime={event.createdAt.toISOString()}>{new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(event.createdAt)}</time></div>
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2.5 text-sm leading-6 text-slate-700">{event.reason}</p>
          </li>)}</ol>}
        </section>
      </div>
    </main>
  )
}
