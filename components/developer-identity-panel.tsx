'use client'

import { useState } from 'react'
import { verifyDeveloperDomainAction } from '@/app/actions/developer-security'
import { BadgeCheck, Globe, KeyRound, ShieldAlert } from 'lucide-react'

type Identity = {
  developerId: string
  status: string
  publisherName: string
  verificationDomain: string | null
  verificationMethod: string
  verifiedAt: Date | string | null
} | null

type KeyRow = {
  id: string
  fingerprint: string
  status: string
  label: string
  createdAt: Date | string
  revokedAt: Date | string | null
  rotatedFromId: string | null
}

type Publisher = {
  msixPublisher: string
  publisherDn: string
  displayName: string
} | null

const statusLabels: Record<string, string> = {
  pending: 'Doğrulama bekliyor',
  verified: 'Doğrulanmış geliştirici',
  trusted: 'Güvenilir geliştirici',
  revoked: 'Yetki kaldırıldı',
  active: 'Etkin',
  rotated: 'Döndürüldü',
}

function formatDate(value: Date | string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('tr-TR')
}

export function DeveloperIdentityPanel({ identity, keys, publisher }: { identity: Identity; keys: KeyRow[]; publisher: Publisher }) {
  const [domain, setDomain] = useState(identity?.verificationDomain ?? '')
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function verifyDomain() {
    setPending(true)
    setNotice('')
    setError('')
    try {
      const data = new FormData()
      data.set('domain', domain)
      const result = await verifyDeveloperDomainAction(data)
      setNotice(`Alan adı doğrulandı: ${result.domain}. PWA paketlerinde alan adı doğrulaması artık kayıtlıdır.`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Alan adı doğrulanamadı.')
    } finally {
      setPending(false)
    }
  }

  return <section className="mt-5 rounded-[2rem] border border-[#dce8d7] bg-white p-6 sm:p-8">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf5e9] text-[#547447]"><BadgeCheck aria-hidden="true" /></span>
        <div>
          <h2 className="text-xl font-bold">Developer ID ve doğrulama</h2>
          <p className="mt-1 text-sm leading-6 text-[#667263]">Geliştirici kimliğin, güvenilir geliştirici kaydın ve PWA alan adı doğrulaması burada yönetilir.</p>
        </div>
      </div>
      {identity && <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${identity.status === 'revoked' ? 'bg-rose-50 text-rose-800' : identity.status === 'pending' ? 'bg-amber-50 text-amber-800' : 'bg-[#edf5e9] text-[#33452e]'}`}>{statusLabels[identity.status] ?? identity.status}</span>}
    </div>

    {!identity ? <p className="mt-5 rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4 text-sm leading-6 text-[#667263]">İlk imzalı paketini kaydettiğinde Developer ID otomatik olarak oluşturulur. Yükleme yaptıktan sonra durumun burada görünür.</p> : <div className="mt-5 grid gap-3 sm:grid-cols-2">
      <div className="rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[#8a9686]">Developer ID</p><p className="mt-1 font-mono text-sm font-bold text-[#1d281d]">{identity.developerId}</p></div>
      <div className="rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[#8a9686]">Yayıncı adı</p><p className="mt-1 font-bold text-[#1d281d]">{identity.publisherName || 'Belirtilmedi'}</p></div>
      <div className="rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[#8a9686]">Doğrulama yöntemi</p><p className="mt-1 text-sm font-semibold text-[#1d281d]">{identity.verificationMethod}</p><p className="mt-1 text-xs text-[#667263]">Doğrulama tarihi: {formatDate(identity.verifiedAt)}</p></div>
      <div className="rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="text-xs font-semibold uppercase tracking-[.12em] text-[#8a9686]">Doğrulanmış alan adı</p><p className="mt-1 text-sm font-semibold text-[#1d281d]">{identity.verificationDomain ?? 'Henüz doğrulanmadı'}</p></div>
    </div>}

    <div className="mt-5 rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-[#33452e]"><Globe aria-hidden="true" className="size-4" /> PWA alan adı doğrulaması</p>
      <p className="mt-1 text-xs leading-5 text-[#667263]">PWA yayınladığın alan adının köküne <code className="rounded bg-white px-1.5 py-0.5 font-mono">storego-verification.txt</code> dosyasını içinde <code className="rounded bg-white px-1.5 py-0.5 font-mono">175069</code> değeriyle koy, sonra alan adını doğrula.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-xs font-semibold text-[#33452e]">Alan adı<input value={domain} onChange={(event) => setDomain(event.target.value)} placeholder="ornek.com" className="h-11 min-w-56 rounded-xl border border-[#dce8d7] bg-white px-3 text-sm font-normal text-[#1d281d] outline-none focus:border-[#547447]" /></label>
        <button type="button" onClick={() => void verifyDomain()} disabled={pending || domain.trim().length < 4} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1d281d] px-4 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">{pending ? 'Doğrulanıyor…' : 'Alan adını doğrula'}</button>
      </div>
      {error && <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
      {notice && <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
    </div>

    {publisher && <div className="mt-5 rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="text-sm font-bold text-[#33452e]">Yayıncı kimliği</p><p className="mt-1 text-xs leading-5 text-[#667263]">MSIX paketlerinin Manifest Publisher değeri BANPAN imza sertifikası Subject değeriyle eşleşmelidir. Yayıncı bilgisi değişirse paket yeniden oluşturulup yeniden imzalanmalıdır.</p><dl className="mt-3 grid gap-2 text-xs"><div className="flex flex-wrap gap-2"><dt className="font-semibold text-[#8a9686]">Görünen ad:</dt><dd className="font-semibold text-[#1d281d]">{publisher.displayName}</dd></div><div className="flex flex-wrap gap-2"><dt className="font-semibold text-[#8a9686]">MSIX Publisher:</dt><dd className="font-mono text-[#1d281d]">{publisher.msixPublisher || 'Belirtilmedi'}</dd></div><div className="flex flex-wrap gap-2"><dt className="font-semibold text-[#8a9686]">Publisher DN:</dt><dd className="font-mono text-[#1d281d]">{publisher.publisherDn || 'Belirtilmedi'}</dd></div></dl></div>}

    <div className="mt-5">
      <p className="flex items-center gap-2 text-sm font-bold text-[#33452e]"><KeyRound aria-hidden="true" className="size-4" /> Anahtar geçmişi ve rotasyon</p>
      {keys.length === 0 ? <p className="mt-2 text-xs text-[#667263]">Henüz kayıtlı bir imza anahtarı geçmişi yok. Anahtar ürettiğinde burada görünür.</p> : <ul className="mt-3 grid gap-2">{keys.map((key) => <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4ebdf] bg-white px-3 py-2.5"><span className="min-w-0"><span className="block truncate font-mono text-xs text-[#1d281d]">{key.fingerprint.slice(0, 26)}…</span><span className="text-[11px] text-[#667263]">Kayıt: {formatDate(key.createdAt)}{key.rotatedFromId ? ' · önceki anahtardan devralındı' : ''}</span></span><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${key.status === 'active' ? 'bg-[#edf5e9] text-[#33452e]' : key.status === 'revoked' ? 'bg-rose-50 text-rose-800' : 'bg-slate-100 text-slate-600'}`}>{statusLabels[key.status] ?? key.status}</span></li>)}</ul>}
      <p className="mt-2 flex items-start gap-2 text-xs leading-5 text-[#667263]"><ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" /> Yeni anahtar üretmek önceki etkin anahtarı otomatik olarak döndürür. İptal edilen anahtarlarla imzalanmış paketler güvenlik akışından geçemez.</p>
    </div>
  </section>
}
