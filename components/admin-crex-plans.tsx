import { adjustUserCrex, approveCrexPlan, createAdminCrexPlan, rejectCrexPlan } from '@/app/actions/admin'
import type { CrexPlanCard } from '@/components/crex-plan-store'

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="h-10 min-w-36 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
}

type PendingPlan = CrexPlanCard & { rejectionReason: string | null }
type Account = { id: string; name: string; email: string }
type ManagedPlan = { id: string; name: string; description: string; price: number; durationDays: number; conversationLimit: number; databaseMb: number; serverMb: number }

export function AdminCrexPlans({ pendingPlans, adminPlans, users }: { pendingPlans: PendingPlan[]; adminPlans: ManagedPlan[]; users: Account[] }) {
  return <>
    <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-xl font-black">Mağaza planı oluştur</h2>
      <p className="mt-1 text-sm text-slate-600">Yönetici planları doğrudan yayına alınır; fiyat Crex cinsindendir ve süre sonunda erişim biter.</p>
      <form action={createAdminCrexPlan} className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        <label className="grid gap-1 text-sm font-semibold">Plan adı<input name="name" required minLength={2} maxLength={80} defaultValue="Crex Plus" className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold">Fiyat · Crex<input name="price" type="number" required min={1} max={1000000} step={1} defaultValue={450} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold">Süre<select name="durationDays" defaultValue={30} className="h-11 rounded-xl border border-slate-200 bg-white px-3"><option value={7}>Haftalık · 7 gün</option><option value={30}>Aylık · 30 gün</option><option value={90}>3 aylık · 90 gün</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Sohbet limiti<input name="conversationLimit" type="number" required min={0} max={10000} step={1} defaultValue={4} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold">Sunucu · MB<input name="serverMb" type="number" required min={0} max={1000000} step={1} defaultValue={20} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold">Veri tabanı · MB<input name="databaseMb" type="number" required min={0} max={1000000} step={1} defaultValue={10} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold md:col-span-2 xl:col-span-3">Açıklama<textarea name="description" required minLength={10} maxLength={1000} rows={2} defaultValue="Crex ile sohbet, sunucu ve veri tabanı kaynaklarını kullan." className="rounded-xl border border-slate-200 p-3" /></label>
        <div className="flex flex-wrap items-end gap-3 md:col-span-2 xl:col-span-3"><SecurityPassword /><button className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white">Planı oluştur ve yayınla</button></div>
      </form>
      {adminPlans.length > 0 && <div className="mt-5 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{adminPlans.map((plan) => <article key={plan.id} className="rounded-xl border border-slate-200 p-4"><h3 className="font-bold">{plan.name} · {plan.price.toLocaleString('tr-TR')} Crex</h3><p className="mt-1 text-sm text-slate-600">{plan.durationDays} gün · {plan.serverMb} MB sunucu · {plan.databaseMb} MB veri tabanı · {plan.conversationLimit} sohbet</p></article>)}</div>}
    </section>
    <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-xl font-black">Crex plan incelemeleri</h2>
      <p className="mt-1 text-sm text-slate-600">Geliştiricilerin haftalık fiyat ve plan haklarını onayla ya da gerekçeyle reddet. Onaylanan planlar Crex mağazasında listelenir; kullanım limitleri mağaza kayıtlarıdır ve harici kaynakları otomatik yapılandırmaz.</p>
      {pendingPlans.length === 0 ? <p className="mt-5 rounded-2xl bg-slate-50 p-5 text-sm text-slate-500">İnceleme bekleyen plan yok.</p> : <div className="mt-5 grid gap-3">{pendingPlans.map((plan) => <article key={plan.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-extrabold">{plan.name} · {plan.price.toLocaleString('tr-TR')} Crex / {plan.durationDays} gün</h3><p className="text-sm text-slate-500">{plan.ownerName ?? 'Geliştirici'} · {plan.ownerId}</p><p className="mt-2 max-w-3xl text-sm leading-6 text-slate-700">{plan.description}</p><p className="mt-2 text-sm font-semibold text-slate-600">{plan.conversationLimit} sohbet · {plan.databaseMb} MB veri tabanı · {plan.serverMb} MB sunucu · {plan.familySharingEnabled ? `aile paylaşımı (${plan.familyMemberLimit} ek üye)` : 'bireysel'}</p></div></div><div className="mt-4 flex flex-wrap items-end gap-3"><form action={approveCrexPlan.bind(null, plan.id)} className="flex flex-wrap items-end gap-2"><SecurityPassword /><button className="h-10 rounded-xl bg-emerald-700 px-4 text-sm font-bold text-white">Onayla ve mağazaya ekle</button></form><form action={rejectCrexPlan.bind(null, plan.id)} className="flex flex-wrap items-end gap-2"><label className="grid gap-1 text-xs font-semibold text-slate-500">Ret gerekçesi<input name="reason" required minLength={10} maxLength={1000} className="h-10 min-w-56 rounded-xl border border-slate-200 px-3 text-sm text-slate-900" /></label><SecurityPassword /><button className="h-10 rounded-xl border border-rose-200 px-4 text-sm font-bold text-rose-700">Reddet</button></form></div></article>)}</div>}
    </section>
    <section className="mt-8 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-xl font-black">Yönetici Crex bakiyesi</h2><p className="mt-1 text-sm text-slate-600">Güvenlik parolasıyla kullanıcıya Crex ekle veya mevcut bakiyesinden düş. Her işlem cüzdan defterine ve güvenlik günlüğüne kaydedilir.</p>
      <form action={adjustUserCrex} className="mt-5 grid gap-3 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-semibold">Kullanıcı<select name="userId" required className="h-11 rounded-xl border border-slate-200 bg-white px-3">{users.map((account) => <option key={account.id} value={account.id}>{account.name} · {account.email}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-semibold">İşlem<select name="direction" required className="h-11 rounded-xl border border-slate-200 bg-white px-3"><option value="give">Crex ver</option><option value="take">Crex geri al</option></select></label>
        <label className="grid gap-1 text-sm font-semibold">Miktar<input name="amount" type="number" required min={1} max={1000000} step={1} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <label className="grid gap-1 text-sm font-semibold">Açıklama<input name="note" required minLength={3} maxLength={120} className="h-11 rounded-xl border border-slate-200 px-3" /></label>
        <div className="flex flex-wrap items-end gap-3 md:col-span-2"><SecurityPassword /><button className="h-10 rounded-xl bg-blue-700 px-4 text-sm font-bold text-white">Bakiyeyi güncelle</button></div>
      </form>
    </section>
  </>
}
