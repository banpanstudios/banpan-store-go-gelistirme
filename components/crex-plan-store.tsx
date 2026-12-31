'use client'

import { addCrexPlanMember, buyCrexPlan, removeCrexPlanMember, submitCrexPlan } from '@/app/actions/crex-plans'
import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'

export type CrexPlanCard = {
  id: string
  ownerId: string
  ownerName: string | null
  name: string
  description: string
  price: number
  durationDays: number
  conversationLimit: number
  databaseMb: number
  serverMb: number
  familySharingEnabled: boolean
  familyMemberLimit: number
}

export type CrexPlanSubmission = { id: string; name: string; status: string; rejectionReason: string | null }
export type CrexPlanSubscription = {
  id: string
  planName: string
  expiresAt: Date
  conversationLimit: number
  databaseMb: number
  serverMb: number
  familySharingEnabled: boolean
  familyMemberLimit: number
  isOwner: boolean
  members: { id: string; name: string; email: string }[]
}

export function CrexPlanStore({ plans, ownPlans, subscriptions, userId }: { plans: CrexPlanCard[]; ownPlans: CrexPlanSubmission[]; subscriptions: CrexPlanSubscription[]; userId: string }) {
  const router = useRouter()
  const [familySharing, setFamilySharing] = useState(false)
  const [pending, startTransition] = useTransition()
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')

  function run(action: () => Promise<unknown>, success: string) {
    setError('')
    setStatus('')
    startTransition(async () => {
      try {
        await action()
        setStatus(success)
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'İşlem tamamlanamadı.')
      }
    })
  }

  function createPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    run(async () => {
      await submitCrexPlan(data)
      form.reset()
      setFamilySharing(false)
    }, 'Plan incelemeye gönderildi. Yönetici onayından sonra mağazada listelenir.')
  }

  return (
    <section className="mt-12" aria-labelledby="crex-plans-heading">
      <div className="border-b border-white/10 pb-5">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Crex üyelikleri</p>
        <h2 id="crex-plans-heading" className="mt-2 text-2xl font-black">Plan mağazası</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">Geliştiricilerin oluşturduğu planları Crex ile satın al. Plan hakları bu mağazada kayıtlıdır; sohbet, veri tabanı ve sunucu kullanımını başka bir Gada hizmetinde otomatik olarak açmaz veya sınırlamaz.</p>
        <a href="/crex/planlar" className="mt-4 inline-flex min-h-10 items-center rounded-xl border border-cyan-200/30 px-4 py-2 text-sm font-bold text-cyan-100 hover:bg-cyan-200/10">Resmî aylık planları gör</a>
      </div>

      {status && <p role="status" className="mt-4 rounded-xl border border-emerald-300/25 bg-emerald-300/10 px-4 py-3 text-sm text-emerald-100">{status}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl border border-rose-300/25 bg-rose-300/10 px-4 py-3 text-sm text-rose-100">{error}</p>}

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {plans.length === 0 ? <p className="rounded-2xl border border-white/10 bg-[#15181e] p-6 text-sm text-zinc-400">Henüz onaylı plan yok.</p> : plans.map((plan) => {
          const isOwner = plan.ownerId === userId
          return <article key={plan.id} className="flex flex-col rounded-2xl border border-white/10 bg-[#15181e] p-5">
            <div className="flex items-start justify-between gap-3"><div><h3 className="text-xl font-black">{plan.name}</h3><p className="mt-1 text-sm text-zinc-400">{plan.ownerName ?? 'Geliştirici'}</p></div><span className="shrink-0 rounded-lg bg-cyan-200/10 px-3 py-1.5 text-sm font-bold text-cyan-100">{plan.price.toLocaleString('tr-TR')} Crex · {plan.durationDays} gün</span></div>
            <p className="mt-3 min-h-12 text-sm leading-6 text-zinc-300">{plan.description}</p>
            <dl className="mt-4 grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-[#20252d] p-3"><dt className="text-zinc-400">Sohbet</dt><dd className="mt-1 font-bold text-white">{plan.conversationLimit}</dd></div><div className="rounded-xl bg-[#20252d] p-3"><dt className="text-zinc-400">Veri tabanı</dt><dd className="mt-1 font-bold text-white">{plan.databaseMb} MB</dd></div><div className="rounded-xl bg-[#20252d] p-3"><dt className="text-zinc-400">Sunucu</dt><dd className="mt-1 font-bold text-white">{plan.serverMb} MB</dd></div></dl>
            <p className="mt-3 text-xs text-zinc-400">{plan.familySharingEnabled ? `Aile paylaşımı · en fazla ${plan.familyMemberLimit} ek üye` : 'Bireysel kullanım'}</p>
            {isOwner ? <p className="mt-5 rounded-xl border border-white/10 px-4 py-3 text-center text-sm text-zinc-400">Kendi planın</p> : <button type="button" disabled={pending} onClick={() => run(() => buyCrexPlan(plan.id), 'Plan satın alındı. Süreli erişim ve kayıtlı haklar hesabına eklendi.')} className="mt-auto min-h-11 rounded-xl bg-cyan-200 px-4 py-2.5 text-sm font-black text-[#101318] hover:bg-cyan-100 disabled:opacity-60">{pending ? 'İşleniyor…' : 'Crex ile satın al'}</button>}
          </article>
        })}
      </div>

      {subscriptions.length > 0 && <section className="mt-10" aria-labelledby="my-plans-heading"><h3 id="my-plans-heading" className="text-xl font-black">Etkin planların</h3><div className="mt-4 grid gap-3">{subscriptions.map((subscription) => <article key={subscription.id} className="rounded-2xl border border-white/10 bg-[#15181e] p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><h4 className="text-lg font-bold">{subscription.planName}{subscription.isOwner ? ' · Sahibi' : ' · Aile üyesi'}</h4><p className="mt-1 text-sm text-zinc-400">Bitiş: {new Date(subscription.expiresAt).toLocaleString('tr-TR')}</p></div><span className="rounded-full bg-emerald-300/10 px-3 py-1 text-xs font-bold text-emerald-100">Etkin</span></div><p className="mt-3 text-sm text-zinc-300">{subscription.conversationLimit} sohbet · {subscription.databaseMb} MB veri tabanı · {subscription.serverMb} MB sunucu</p>
            {subscription.isOwner && subscription.familySharingEnabled && <div className="mt-4 border-t border-white/10 pt-4"><p className="text-sm font-semibold">Aile üyeleri ({subscription.members.length}/{subscription.familyMemberLimit})</p><ul className="mt-2 grid gap-2">{subscription.members.map((member) => <li key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#20252d] px-3 py-2 text-sm"><span>{member.name} · {member.email}</span><button type="button" disabled={pending} onClick={() => run(() => removeCrexPlanMember(subscription.id, member.id), 'Aile üyesi kaldırıldı.')} className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-zinc-200 hover:border-rose-300/40 hover:text-rose-100">Kaldır</button></li>)}</ul>{subscription.members.length < subscription.familyMemberLimit && <FamilyMemberForm subscriptionId={subscription.id} disabled={pending} onAdd={(email) => run(() => addCrexPlanMember(subscription.id, email), 'Kullanıcı aile planına eklendi.')} />}</div>}
          </article>)}</div></section>}

      <section className="mt-10 rounded-2xl border border-white/10 bg-[#15181e] p-5 sm:p-7" aria-labelledby="submit-plan-heading">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-cyan-200">Geliştirici alanı</p><h3 id="submit-plan-heading" className="mt-2 text-xl font-black">Yeni plan gönder</h3><p className="mt-2 text-sm leading-6 text-zinc-400">Planlar yönetici onayından sonra mağazada yayımlanır. Ücret haftalık tahsil edilir; otomatik yenileme yoktur.</p>
        {ownPlans.length > 0 && <ul className="mt-4 grid gap-2">{ownPlans.map((plan) => <li key={plan.id} className="rounded-xl border border-white/10 px-4 py-3 text-sm"><span className="font-semibold">{plan.name}</span><span className="ml-2 text-zinc-400">{plan.status === 'pending' ? 'İncelemede' : plan.status === 'approved' ? 'Onaylandı' : `Reddedildi${plan.rejectionReason ? ` · ${plan.rejectionReason}` : ''}`}</span></li>)}</ul>}
        <form onSubmit={createPlan} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">Plan adı<input name="name" required minLength={2} maxLength={80} className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" placeholder="Plus" /></label>
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">Haftalık fiyat · Crex<input name="price" type="number" min={1} max={1000000} step={1} required className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" placeholder="650" /></label>
          <label className="grid gap-2 text-sm font-semibold text-zinc-200 sm:col-span-2">Açıklama<textarea name="description" required minLength={10} maxLength={1000} rows={3} className="rounded-xl border border-white/10 bg-[#0c0e12] px-3 py-2.5 text-white" placeholder="Planın özellikleri ve kullanım koşulları" /></label>
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">Başlatılabilir sohbet<input name="conversationLimit" type="number" min={0} max={10000} step={1} required className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" defaultValue={4} /></label>
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">Veri tabanı · MB<input name="databaseMb" type="number" min={0} max={1000000} step={1} required className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" defaultValue={20} /></label>
          <label className="grid gap-2 text-sm font-semibold text-zinc-200">Sunucu · MB<input name="serverMb" type="number" min={0} max={1000000} step={1} required className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" defaultValue={10} /></label>
          <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-zinc-200"><input name="familySharingEnabled" type="checkbox" checked={familySharing} onChange={(event) => setFamilySharing(event.target.checked)} className="size-4 accent-cyan-200" />İsteğe bağlı aile paylaşımı</label>
          {familySharing && <label className="grid gap-2 text-sm font-semibold text-zinc-200">Ek aile üyesi<input name="familyMemberLimit" type="number" min={1} max={20} step={1} required className="h-11 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-white" defaultValue={3} /></label>}
          <button disabled={pending} className="min-h-12 rounded-xl bg-cyan-200 px-5 py-3 text-sm font-black text-[#101318] hover:bg-cyan-100 disabled:opacity-60 sm:col-span-2">{pending ? 'Gönderiliyor…' : 'Onay için gönder'}</button>
        </form>
      </section>
    </section>
  )
}

function FamilyMemberForm({ subscriptionId, disabled, onAdd }: { subscriptionId: string; disabled: boolean; onAdd: (email: string) => void }) {
  const [email, setEmail] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    onAdd(email)
    setEmail('')
  }
  return <form onSubmit={submit} data-subscription={subscriptionId} className="mt-3 flex flex-wrap gap-2"><label className="sr-only" htmlFor={`family-email-${subscriptionId}`}>Aile üyesinin e-posta adresi</label><input id={`family-email-${subscriptionId}`} type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="kullanici@ornek.com" className="h-10 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0c0e12] px-3 text-sm text-white" /><button disabled={disabled} className="min-h-10 rounded-xl border border-cyan-200/40 px-4 text-sm font-bold text-cyan-100 hover:bg-cyan-200/10 disabled:opacity-60">Üye ekle</button></form>
}
