'use client'

import { buyCrexPlan } from '@/app/actions/crex-plans'
import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

type OfficialPlan = {
  id: string
  name: string
  description: string
  price: number
  durationDays: number
  conversationLimit: number
  databaseMb: number
  serverMb: number
}

export function CrexOfficialPlans({ plans, balance, activePlanIds }: { plans: OfficialPlan[]; balance: number; activePlanIds: string[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  function purchase(plan: OfficialPlan) {
    setMessage('')
    setError('')
    startTransition(async () => {
      try {
        await buyCrexPlan(plan.id)
        setMessage(`${plan.name} planı etkinleştirildi. ${plan.durationDays} günlük hakkın hesabına eklendi.`)
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Satın alma tamamlanamadı.')
      }
    })
  }

  return (
    <main className="min-h-screen bg-[#0c0e12] px-5 pb-16 pt-10 text-white sm:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="flex flex-col gap-6 border-b border-white/10 pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · CREX</p>
            <h1 className="mt-3 text-balance text-4xl font-black tracking-tight sm:text-5xl">Resmî planlar</h1>
            <p className="mt-4 max-w-2xl text-pretty text-base leading-relaxed text-zinc-400">İhtiyacına uygun süreyi ve kaynakları seç. Ödeme Crex bakiyenden yapılır; plan süresi bitince erişim sona erer.</p>
          </div>
          <div className="shrink-0 rounded-2xl border border-cyan-200/20 bg-cyan-200/5 px-5 py-4">
            <p className="text-sm text-zinc-400">Crex bakiyen</p>
            <p className="mt-1 text-2xl font-black text-cyan-100">{balance.toLocaleString('tr-TR')} <span className="text-sm">CREX</span></p>
          </div>
        </header>

        {message && <p role="status" className="mt-5 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-100">{message}</p>}
        {error && <p role="alert" className="mt-5 rounded-xl border border-rose-300/25 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">{error}</p>}

        {plans.length === 0 ? <section className="mt-8 rounded-2xl border border-white/10 bg-[#15181e] p-8"><h2 className="text-xl font-bold">Planlar hazırlanıyor</h2><p className="mt-2 text-sm leading-relaxed text-zinc-400">Yeni resmî Crex planları eklendiğinde burada görünecek.</p></section> : <section className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3" aria-label="Satın alınabilir resmî Crex planları">{plans.map((plan) => {
          const active = activePlanIds.includes(plan.id)
          return <article key={plan.id} className="flex flex-col rounded-2xl border border-white/10 bg-[#15181e] p-6">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Resmî plan</p><h2 className="mt-2 text-2xl font-black">{plan.name}</h2></div><p className="shrink-0 rounded-xl bg-cyan-200/10 px-3 py-2 text-sm font-bold text-cyan-100">{plan.durationDays} gün</p></div>
            <p className="mt-4 min-h-12 text-sm leading-relaxed text-zinc-400">{plan.description}</p>
            <dl className="mt-6 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#20252d] p-3"><dt className="text-xs text-zinc-400">Sohbet</dt><dd className="mt-1 font-bold">{plan.conversationLimit}</dd></div>
              <div className="rounded-xl bg-[#20252d] p-3"><dt className="text-xs text-zinc-400">Sunucu</dt><dd className="mt-1 font-bold">{plan.serverMb} MB</dd></div>
              <div className="rounded-xl bg-[#20252d] p-3"><dt className="text-xs text-zinc-400">Veri tabanı</dt><dd className="mt-1 font-bold">{plan.databaseMb} MB</dd></div>
            </dl>
            <div className="mt-6 flex items-end justify-between gap-3 border-t border-white/10 pt-5"><p className="text-2xl font-black">{plan.price.toLocaleString('tr-TR')} <span className="text-sm font-semibold text-zinc-400">Crex</span></p><button type="button" disabled={pending || active} onClick={() => purchase(plan)} className="min-h-11 rounded-xl bg-cyan-200 px-4 py-2 text-sm font-black text-[#101318] transition hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-50">{active ? 'Zaten etkin' : pending ? 'İşleniyor…' : 'Planı al'}</button></div>
          </article>
        })}</section>}

        <aside className="mt-8 rounded-2xl border border-white/10 bg-[#111419] p-5 text-sm leading-relaxed text-zinc-400"><p className="font-semibold text-zinc-200">Plan hakları hakkında</p><p className="mt-2">Bu sayfa plan süresi ve tanımlı limitleri kaydeder. Sohbet, sunucu ve veri tabanı hakları bağlı hizmetlerde ayrıca etkinleştirilmedikçe otomatik kullanım kotası uygulamaz.</p><a href="/crex" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-white/15 px-4 py-2 font-semibold text-zinc-200 hover:border-cyan-200/40">Crex mağazasına dön</a></aside>
      </div>
    </main>
  )
}
