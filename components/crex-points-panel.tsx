import Link from 'next/link'
import { ArrowDownLeft, ArrowUpRight, Coins, ExternalLink } from 'lucide-react'
import { CrexAccountEnrollment } from '@/components/crex-account-enrollment'
import { DailyCrexClaim } from '@/components/daily-crex-claim'
import { crexTransactionLabels, type CrexContactDetails } from '@/lib/crex-account'

type CrexTransaction = { id: string; amount: number; reason: string; createdAt: Date }

type CrexPointsPanelProps = {
  balance: number
  downloadReward: number
  purchaseReward: number
  transactions: CrexTransaction[]
  cardEnabled: boolean
  crexAccountReady: boolean
  contactDetails: CrexContactDetails
}

const transactionLabels = crexTransactionLabels

const pointRules = [
  { action: 'Yayınlanmış bir uygulamayı indirme', reward: (downloadReward: number) => `+${downloadReward} Crex`, note: 'Kullanıcı başına, uygulama başına bir kez' },
  { action: 'Crex ile uygulama satın alma', reward: (_downloadReward: number, purchaseReward: number) => `+${purchaseReward} Crex`, note: 'Başarılı satın alma başına' },
  { action: 'Uygulama veya yazı tipi alma', reward: () => 'Ürün fiyatı', note: 'Satın alımda bakiyenden düşülür' },
]

export function CrexPointsPanel({ balance, downloadReward, purchaseReward, transactions, cardEnabled, crexAccountReady, contactDetails }: CrexPointsPanelProps) {
  return (
    <section id="crex-points" aria-labelledby="crex-points-title" className="mt-12 scroll-mt-24 rounded-3xl border border-white/10 bg-[#14151a] p-5 sm:p-7 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.18em] text-[#62d3fa]">Crex ödül sistemi</p>
          <h2 id="crex-points-title" className="mt-2 text-2xl font-black tracking-[-.04em] text-white sm:text-3xl">Puan kazan, mağazada kullan.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">Crex hesabı açarak puan kurallarını ve bakiyeni görüntüleyebilirsin.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/crex/hesap" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#62d3fa]/40 bg-[#62d3fa]/10 px-4 text-sm font-semibold text-[#8ce1ff] transition hover:border-[#62d3fa]/70 hover:bg-[#62d3fa]/20">
            Crex hesap merkezi <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
          <Link href="/crex" className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-white/10 px-4 text-sm font-semibold text-zinc-200 transition hover:border-[#62d3fa]/50 hover:text-[#8ce1ff]">
            Crex mağazasına git <ExternalLink aria-hidden="true" className="size-4" />
          </Link>
        </div>
      </div>

      {!crexAccountReady ? <CrexAccountEnrollment contactDetails={contactDetails} /> : <>
        <DailyCrexClaim />
        <div className="mt-6 grid gap-5 xl:grid-cols-[.8fr_1.2fr]">
          {cardEnabled ? <article className="relative isolate overflow-hidden rounded-[1.6rem] border border-cyan-100/20 bg-gradient-to-br from-[#123c52] via-[#0d2234] to-[#171527] p-5 shadow-[0_22px_55px_-25px_rgba(34,211,238,.45)] sm:p-6">
            <div className="absolute -right-12 -top-16 -z-10 size-48 rounded-full border-[24px] border-cyan-100/10" aria-hidden="true" />
            <div className="absolute bottom-0 right-0 -z-10 size-44 rounded-full bg-blue-500/15 blur-3xl" aria-hidden="true" />
            <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-3 text-[#8ce1ff]"><Coins aria-hidden="true" className="size-5" /><h3 className="text-sm font-bold text-zinc-100">BANPAN Pay</h3></div><span className="rounded-full border border-cyan-100/20 bg-white/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.14em] text-cyan-100">Sanal Crex kartı</span></div>
            <p className="mt-8 text-xs font-semibold uppercase tracking-[.16em] text-white/60">Mağaza içi puan bakiyesi</p>
            <p className="mt-2 flex items-baseline gap-2"><span className="text-4xl font-black tracking-tight text-white">{balance.toLocaleString('tr-TR')}</span><span className="text-sm font-bold text-[#8ce1ff]">CREX</span></p>
            <div className="mt-6 flex items-end justify-between gap-3 border-t border-white/10 pt-4"><p className="max-w-[15rem] text-[11px] leading-5 text-white/65">BANPAN Pay bağlı değildir. Crex puanlarınızı lütfen sadece bu mağaza kullanın veya başka kullanıcılara hediye edin.</p><Link href="/crex" className="shrink-0 rounded-lg bg-cyan-300 px-3 py-2 text-xs font-extrabold text-[#07121a] transition hover:bg-cyan-100">Puan harca</Link></div>
          </article> : <article className="rounded-2xl border border-[#263541] bg-gradient-to-br from-[#122431] to-[#17191f] p-5 sm:p-6"><div className="flex items-center gap-3 text-[#8ce1ff]"><Coins aria-hidden="true" className="size-5" /><h3 className="text-sm font-bold text-zinc-200">Mevcut Crex bakiyen</h3></div><p className="mt-5 flex items-baseline gap-2"><span className="text-4xl font-black tracking-tight text-white">{balance.toLocaleString('tr-TR')}</span><span className="text-sm font-bold text-[#8ce1ff]">CREX</span></p><Link href="/crex" className="mt-3 inline-block text-xs font-bold text-[#8ce1ff]">Crex mağazasına git →</Link></article>}

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#101115]">
            <div className="border-b border-white/10 px-4 py-3.5"><h3 className="text-sm font-bold text-white">Crex puan tablosu</h3></div>
            <div className="overflow-x-auto"><table className="w-full min-w-[35rem] text-left text-sm"><caption className="sr-only">Crex kazanma ve harcama kuralları</caption><thead className="text-xs uppercase tracking-wide text-zinc-500"><tr><th scope="col" className="px-4 py-3 font-semibold">İşlem</th><th scope="col" className="px-4 py-3 font-semibold">Puan</th><th scope="col" className="px-4 py-3 font-semibold">Kural</th></tr></thead><tbody className="divide-y divide-white/5 text-zinc-300">{pointRules.map((rule) => <tr key={rule.action}><th scope="row" className="px-4 py-3.5 font-medium">{rule.action}</th><td className="px-4 py-3.5 font-bold text-[#8ce1ff]">{rule.reward(downloadReward, purchaseReward)}</td><td className="px-4 py-3.5 text-xs text-zinc-500">{rule.note}</td></tr>)}</tbody></table></div>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-white/10 bg-[#101115]">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5"><h3 className="text-sm font-bold text-white">Son Crex hareketlerin</h3><span className="text-xs text-zinc-500">Hesabına özel</span></div>
          {transactions.length === 0 ? <p className="px-4 py-5 text-sm text-zinc-400">Henüz Crex hareketin yok. Uygulama keşfederek puan kazanmaya başlayabilirsin.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[30rem] text-left text-sm"><caption className="sr-only">Hesabının son Crex işlemleri</caption><thead className="text-xs uppercase tracking-wide text-zinc-500"><tr><th scope="col" className="px-4 py-3 font-semibold">İşlem</th><th scope="col" className="px-4 py-3 font-semibold">Tarih</th><th scope="col" className="px-4 py-3 text-right font-semibold">Değişim</th></tr></thead><tbody className="divide-y divide-white/5">{transactions.map((transaction) => <tr key={transaction.id}><th scope="row" className="px-4 py-3.5 font-medium text-zinc-300">{transactionLabels[transaction.reason] ?? 'Crex hareketi'}</th><td className="px-4 py-3.5 text-xs text-zinc-500"><time dateTime={transaction.createdAt.toISOString()}>{new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' }).format(transaction.createdAt)}</time></td><td className={`px-4 py-3.5 text-right font-bold ${transaction.amount > 0 ? 'text-emerald-400' : 'text-zinc-300'}`}><span className="inline-flex items-center justify-end gap-1">{transaction.amount > 0 ? <ArrowDownLeft aria-hidden="true" className="size-3.5" /> : <ArrowUpRight aria-hidden="true" className="size-3.5" />}{transaction.amount > 0 ? '+' : ''}{transaction.amount} Crex</span></td></tr>)}</tbody></table></div>}
        </div>
      </>}
    </section>
  )
}
