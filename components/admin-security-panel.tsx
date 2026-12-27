import type { getAdminData } from '@/app/actions/admin'
import {
  checkSigningServiceHealthAction,
  retryAppSigning,
  revokeDeveloperSigningKey,
  runAppSecurityAuditAction,
  runSecurityAuditScan,
  setDeveloperVerification,
  syncCertificatesAction,
  updatePublisherProfile,
} from '@/app/actions/security'
import { getSecurityServiceStatus } from '@/lib/security/workflow'
import { BadgeCheck, Check, KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react'

type AdminData = Awaited<ReturnType<typeof getAdminData>>

const cardClass = 'rounded-3xl border border-white/10 bg-[#14121b] p-6 text-slate-100 shadow-sm'
const inputClass = 'h-10 w-full rounded-xl border border-white/15 bg-[#0e0c13] px-3 text-sm text-slate-100 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20'
const smallButtonClass = 'h-10 rounded-xl border border-white/15 bg-[#191621] px-3 text-xs font-bold text-slate-100'
const primaryButtonClass = 'h-10 rounded-xl bg-violet-600 px-4 text-xs font-bold text-white hover:bg-violet-500'

function SecurityPassword() {
  return <label className="grid gap-1 text-xs font-semibold text-slate-500">Güvenlik parolası<input type="password" name="securityPassword" required autoComplete="current-password" className="h-10 min-w-32 rounded-xl border border-white/15 bg-[#0e0c13] px-3 text-sm text-slate-100 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-500/20" /></label>
}

function formatDateTime(value: Date | string | null | undefined) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

function shortHash(value: string | null | undefined, size = 12) {
  if (!value) return '—'
  return value.length <= size * 2 ? value : `${value.slice(0, size)}…${value.slice(-size)}`
}

function developerStatusLabel(status: string) {
  return ({ pending: 'Doğrulama bekliyor', verified: 'Doğrulanmış', trusted: 'Güvenilir', revoked: 'Yetki kaldırıldı' } as Record<string, string>)[status] ?? status
}

function developerStatusClass(status: string) {
  if (status === 'revoked') return 'bg-rose-50 text-rose-800'
  if (status === 'pending') return 'bg-amber-50 text-amber-800'
  if (status === 'trusted') return 'bg-emerald-50 text-emerald-800'
  return 'bg-blue-50 text-blue-800'
}

function authenticodeStatusLabel(status: string, fileType: string) {
  if (!status) return fileType === 'MSIX' ? 'İmza bekliyor' : 'Bekliyor'
  return ({ signed: 'Authenticode imzalı', signing: 'İmzalanıyor', failed: 'İmzalama başarısız', not_required: 'PWA · Authenticode gerekmez', requires_resign: 'Yeniden imza gerekli' } as Record<string, string>)[status] ?? status
}

function authenticodeStatusClass(status: string) {
  if (status === 'signed') return 'bg-emerald-50 text-emerald-800'
  if (status === 'failed' || status === 'requires_resign') return 'bg-rose-50 text-rose-800'
  if (status === 'not_required') return 'bg-white/10 text-slate-300'
  return 'bg-amber-50 text-amber-800'
}

function jobStatusLabel(status: string) {
  return ({ queued: 'Kuyrukta', signing: 'İmzalanıyor', verifying: 'Doğrulanıyor', signed: 'İmzalı', failed: 'Başarısız', blocked: 'Engellendi' } as Record<string, string>)[status] ?? status
}

function certificateStatusLabel(status: string) {
  return ({ active: 'Geçerli', expiring: 'Süresi yaklaşıyor', expired: 'Süresi dolmuş', revoked: 'İptal edilmiş', unknown: 'Bilinmiyor' } as Record<string, string>)[status] ?? status
}

function certificateStatusClass(status: string) {
  if (status === 'active') return 'bg-emerald-50 text-emerald-800'
  if (status === 'expiring') return 'bg-amber-50 text-amber-800'
  return 'bg-rose-50 text-rose-800'
}

export function AdminSecurityPanel({ data }: { data: AdminData }) {
  const service = getSecurityServiceStatus()
  const failedJobs = data.authenticodeJobs.filter((job) => job.status === 'failed' || job.status === 'blocked')
  const lastScan = data.auditLogs.find((log) => log.action === 'security.audit.scan')
  const msixApps = data.managedApps.filter((app) => app.packageUrl && (app.packageFileType || app.authenticodeStatus || app.status === 'pending_review' || app.status === 'draft'))
  const activeCertificates = data.certificates.filter((certificate) => certificate.status === 'active').length
  const trustedDevelopers = data.developerIdentities.filter((identity) => identity.status === 'trusted' || identity.status === 'verified').length
  const latestAnalyses = data.analyses.slice(0, 12)
  const recentAudits = data.auditLogs.slice(0, 30)

  return <div id="admin-security" aria-labelledby="admin-security-title" className="mt-8 flex flex-col gap-6">
    <header className="rounded-3xl bg-[#0b1220] p-6 text-slate-100 shadow-sm ring-1 ring-slate-800 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.16em] text-sky-400">Güvenlik yönetimi</p>
          <h2 id="admin-security-title" className="mt-2 text-2xl font-black sm:text-3xl">Geliştirici doğrulama ve imzalama merkezi</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">Geliştirici kimlikleri, BANPAN dijital imzaları, Windows Authenticode işleri, sertifikalar, yayıncılar ve güvenlik denetim kayıtları tek panelde yönetilir.</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${service.signingServiceConfigured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}><ShieldCheck aria-hidden="true" className="size-3.5" /> Windows Signing Service {service.signingServiceConfigured ? 'bağlı' : 'yapılandırılmadı'}</span>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 ${service.centralSignerConfigured ? 'bg-emerald-500/15 text-emerald-300' : 'bg-rose-500/15 text-rose-300'}`}><KeyRound aria-hidden="true" className="size-3.5" /> Merkezi BANPAN anahtarı {service.centralSignerConfigured ? 'hazır' : 'yapılandırılmadı'}</span>
        </div>
      </div>
      <dl className="mt-6 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl bg-white/5 p-4"><dt className="text-xs font-semibold text-slate-400">Doğrulanmış / güvenilir geliştirici</dt><dd className="mt-1 text-2xl font-black">{trustedDevelopers}</dd></div>
        <div className="rounded-2xl bg-white/5 p-4"><dt className="text-xs font-semibold text-slate-400">Geçerli imza sertifikası</dt><dd className="mt-1 text-2xl font-black">{activeCertificates}</dd></div>
        <div className="rounded-2xl bg-white/5 p-4"><dt className="text-xs font-semibold text-slate-400">Authenticode işi</dt><dd className="mt-1 text-2xl font-black">{data.authenticodeJobs.length}</dd></div>
        <div className="rounded-2xl bg-white/5 p-4"><dt className="text-xs font-semibold text-slate-400">Başarısız imzalama uyarısı</dt><dd className={`mt-1 text-2xl font-black ${failedJobs.length ? 'text-rose-300' : ''}`}>{failedJobs.length}</dd></div>
      </dl>
      <form action={runSecurityAuditScan} className="mt-5 flex flex-wrap items-end gap-3">
        <SecurityPassword />
        <button className="h-10 rounded-xl bg-sky-500 px-4 text-xs font-bold text-[#04101f]">Güvenlik taramasını çalıştır</button>
        <p className="text-xs text-slate-400">{lastScan ? `Son tarama: ${formatDateTime(lastScan.createdAt)} · ${lastScan.message}` : 'Henüz güvenlik taraması çalıştırılmadı.'}</p>
      </form>
      {service.centralSignerConfigured ? null : <p className="mt-4 rounded-2xl border border-rose-400/30 bg-rose-500/10 p-4 text-sm leading-6 text-rose-200">Merkezi BANPAN imza anahtarı <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">BANPAN_SIGNING_PRIVATE_KEY</code> olarak ayarlanmadığı için paketler BANPAN Developer Digital Signature ile onaylanamaz. <code className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-xs">node scripts/generate-banpan-signing-key.mjs</code> ile anahtar üretip gizli ortam değişkeni olarak ekleyin.</p>}
    </header>

    <div className={cardClass}>
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><ShieldAlert aria-hidden="true" className="size-5 text-rose-600" /> Başarısız imzalama uyarıları</h3>
      <p className="mt-1 text-sm text-slate-600">Engellenen veya başarısız olan Authenticode işleri. Bu paketler yayınlanamaz ve indirilemez; imzalama servisi ve sertifika durumunu kontrol edip yeniden deneyin.</p>
      {failedJobs.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Bekleyen imzalama uyarısı yok.</p> : <ul className="mt-4 grid gap-3">{failedJobs.map((job) => <li key={job.id} className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-bold text-rose-100">{job.appName ?? job.appId ?? 'Uygulama'} · {job.packageFileName}</p><p className="mt-1 break-words text-xs leading-5 text-rose-200">{job.error}</p><p className="mt-1 text-[11px] text-rose-300">#{job.id} · {formatDateTime(job.createdAt)}</p></div>{job.appId && <form action={retryAppSigning} className="flex flex-wrap items-end gap-2"><input type="hidden" name="appId" value={job.appId} /><SecurityPassword /><button className={primaryButtonClass}>Yeniden dene</button></form>}</div></li>)}</ul>}
    </div>

    <div className={cardClass} id="admin-developer-verification">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><BadgeCheck aria-hidden="true" className="size-5 text-violet-300" /> Developer Verification</h3>
      <p className="mt-1 text-sm text-slate-600">Geliştirici kimlikleri, storego-verification.txt doğrulaması ve güvenilir geliştirici kayıtları. Yetkisi kaldırılan geliştiricilerin paketleri güvenlik akışından geçemez.</p>
      {data.developerIdentities.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Henüz geliştirici kimliği yok. İlk imzalı paket kaydında otomatik oluşturulur.</p> : <ul className="mt-4 grid gap-3">{data.developerIdentities.map((identity) => <li key={identity.userId} className="rounded-2xl border border-white/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-extrabold text-slate-100">{identity.publisherName || identity.userName || 'Geliştirici'}</p><p className="mt-1 text-sm text-slate-500">{identity.userName ?? 'Hesap'} · {identity.userEmail ?? identity.userId}</p><p className="mt-1 font-mono text-xs text-slate-500">{identity.developerId}</p><p className="mt-1 text-xs text-slate-500">Yöntem: {identity.verificationMethod}{identity.verificationDomain ? ` · alan adı: ${identity.verificationDomain}` : ''} · Doğrulama: {formatDateTime(identity.verifiedAt)}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${developerStatusClass(identity.status)}`}>{developerStatusLabel(identity.status)}</span></div><form action={setDeveloperVerification} className="mt-3 flex flex-wrap items-end gap-2"><input type="hidden" name="userId" value={identity.userId} /><label className="grid gap-1 text-xs font-semibold text-slate-500">Durum<select name="status" defaultValue={identity.status} className="h-10 rounded-xl border border-white/15 bg-[#0e0c13] px-3 text-sm text-slate-100"><option value="pending">Doğrulama bekliyor</option><option value="verified">Doğrulanmış</option><option value="trusted">Güvenilir geliştirici</option><option value="revoked">Yetkiyi kaldır</option></select></label><SecurityPassword /><button className={primaryButtonClass}>Doğrulamayı güncelle</button></form></li>)}</ul>}
    </div>

    <div className={cardClass} id="admin-authenticode-manager">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><ShieldCheck aria-hidden="true" className="size-5 text-emerald-700" /> Authenticode Signing Manager</h3>
      <p className="mt-1 text-sm text-slate-600">MSIX paketleri Microsoft SignTool (SHA-256 + RFC 3161 zaman damgası) ile izole Windows Signing Service üzerinde imzalanır. İmzalama tamamlanmadan hiçbir Windows paketi yayınlanmaz veya indirilemez.</p>
      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-2xl bg-white/5 p-4">
        <form action={checkSigningServiceHealthAction} className="flex flex-wrap items-end gap-2"><SecurityPassword /><button className={smallButtonClass}>Servis sağlığını kontrol et</button></form>
        <p className="text-xs text-slate-500">Zaman damgası otoritesi: <span className="font-mono">{service.timestampUrl}</span></p>
      </div>
      {msixApps.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Kayıtlı Windows paketi yok.</p> : <ul className="mt-4 grid gap-3">{msixApps.map((app) => <li key={app.id} className="rounded-2xl border border-white/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-extrabold text-slate-100">{app.name}</p><p className="mt-1 text-xs text-slate-500">{app.packageFileName || 'Dosya adı yok'} · {app.packageFileType || 'Tür belirlenmedi'} · v{app.version}</p><p className="mt-1 text-xs text-slate-500">Manifest Publisher: <span className="font-mono">{app.packageManifestPublisher || '—'}</span> · Manifest türü: {app.packageFileType || '—'}</p>{app.authenticodeCertificateSubject && <p className="mt-1 text-xs text-slate-500">Sertifika Subject: <span className="font-mono">{app.authenticodeCertificateSubject}</span></p>}{app.authenticodeCertificateThumbprint && <p className="mt-1 font-mono text-[11px] text-slate-400">Thumbprint: {app.authenticodeCertificateThumbprint}</p>}{app.authenticodeSha256 && <p className="mt-1 text-[11px] text-slate-400">İmzalı SHA-256: {shortHash(app.authenticodeSha256)}</p>}<p className="mt-1 text-xs text-slate-500">Geliştirici ID: <span className="font-mono">{app.developerId || '—'}</span> · BANPAN imzası: {app.banpanSignatureVerified ? 'doğrulandı' : 'yok'}</p></div><div className="flex flex-col items-end gap-2"><span className={`rounded-full px-3 py-1 text-xs font-bold ${authenticodeStatusClass(app.authenticodeStatus)}`}>{authenticodeStatusLabel(app.authenticodeStatus, app.packageFileType)}</span><div className="flex flex-wrap justify-end gap-2"><form action={retryAppSigning} className="flex flex-wrap items-end gap-2"><input type="hidden" name="appId" value={app.id} /><SecurityPassword /><button className={primaryButtonClass}>İmzala / yeniden imzala</button></form><form action={runAppSecurityAuditAction} className="flex flex-wrap items-end gap-2"><input type="hidden" name="appId" value={app.id} /><SecurityPassword /><button className={smallButtonClass}>Canlı doğrula</button></form></div></div></div></li>)}</ul>}
    </div>

    <div className={cardClass} id="admin-certificate-manager">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><KeyRound aria-hidden="true" className="size-5 text-amber-700" /> Certificate Manager</h3>
      <p className="mt-1 text-sm text-slate-600">Kod imzalama sertifikaları yalnızca izole imzalama servisinde tutulur. Burada yalnızca sertifika üst verisi ve durum önbelleği görüntülenir; PFX parolası veya özel anahtar asla saklanmaz.</p>
      <form action={syncCertificatesAction} className="mt-4 flex flex-wrap items-end gap-2 rounded-2xl bg-white/5 p-4"><SecurityPassword /><button className={primaryButtonClass}>Sertifikaları servisten senkronize et</button></form>
      {data.certificates.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Sertifika önbelleği boş. İmzalama servisi bağlıysa senkronize edin; sertifika yoksa Authenticode imzalama çalışmaz.</p> : <ul className="mt-4 grid gap-3">{data.certificates.map((certificate) => <li key={certificate.id} className="rounded-2xl border border-white/10 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="font-mono text-sm font-bold text-slate-100">{certificate.subject}</p><p className="mt-1 text-xs text-slate-500">Sağlayıcı: {certificate.provider.toUpperCase()} · Veren: {certificate.issuer || '—'}</p><p className="mt-1 font-mono text-[11px] text-slate-400">{certificate.thumbprint}</p><p className="mt-1 text-xs text-slate-500">Geçerlilik: {formatDateTime(certificate.notBefore)} → {formatDateTime(certificate.notAfter)} · Son senkron: {formatDateTime(certificate.lastSyncedAt)}</p></div><span className={`h-fit rounded-full px-3 py-1 text-xs font-bold ${certificateStatusClass(certificate.status)}`}>{certificateStatusLabel(certificate.status)}</span></div></li>)}</ul>}
    </div>

    <div className={cardClass} id="admin-publisher-management">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><BadgeCheck aria-hidden="true" className="size-5 text-slate-300" /> Publisher Management</h3>
      <p className="mt-1 text-sm text-slate-600">BANPAN Corporation yayıncı kimliği ve geliştirici yayıncı bilgileri. Yayıncı bilgisi değiştirilirse mevcut MSIX paketleri <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-xs">requires_resign</code> durumuna alınır ve yeniden imzalanmalıdır.</p>
      <ul className="mt-4 grid gap-3">
        {data.publishers.map((publisher) => <li key={publisher.id} className="rounded-2xl border border-white/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-extrabold text-slate-100">{publisher.displayName}</p><span className={`rounded-full px-3 py-1 text-xs font-bold ${publisher.type === 'banpan' ? 'bg-white/15 text-white' : 'bg-white/10 text-slate-200'}`}>{publisher.type === 'banpan' ? 'BANPAN Corporation' : 'Geliştirici yayıncısı'}</span></div>
          <form action={updatePublisherProfile} className="mt-3 grid gap-3 sm:grid-cols-2">
            {publisher.type === 'developer' ? <input type="hidden" name="userId" value={publisher.userId ?? ''} /> : <input type="hidden" name="publisherId" value={publisher.id} />}
            <label className="grid gap-1 text-xs font-semibold text-slate-500">Görünen ad<input name="displayName" required minLength={2} maxLength={120} defaultValue={publisher.displayName} className={inputClass} /></label>
            <label className="grid gap-1 text-xs font-semibold text-slate-500">Publisher DN<input name="publisherDn" defaultValue={publisher.publisherDn} className={inputClass} placeholder="CN=..., O=..., C=TR" /></label>
            <label className="grid gap-1 text-xs font-semibold text-slate-500">MSIX Publisher<input name="msixPublisher" defaultValue={publisher.msixPublisher} className={`${inputClass} sm:col-span-2`} placeholder="CN=..." /></label>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2"><SecurityPassword /><button className={primaryButtonClass}>Yayıncıyı kaydet</button></div>
          </form>
        </li>)}
        {data.developerIdentities.filter((identity) => !data.publishers.some((publisher) => publisher.userId === identity.userId)).map((identity) => <li key={`dev-${identity.userId}`} className="rounded-2xl border border-dashed border-white/15 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-extrabold text-slate-100">{identity.publisherName || identity.userName || 'Geliştirici'}</p><span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-slate-300">Yayıncı profili yok</span></div>
          <form action={updatePublisherProfile} className="mt-3 grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="userId" value={identity.userId} />
            <label className="grid gap-1 text-xs font-semibold text-slate-500">Görünen ad<input name="displayName" required minLength={2} maxLength={120} defaultValue={identity.publisherName || identity.userName || ''} className={inputClass} /></label>
            <label className="grid gap-1 text-xs font-semibold text-slate-500">Publisher DN<input name="publisherDn" defaultValue="" className={inputClass} placeholder="CN=..." /></label>
            <label className="grid gap-1 text-xs font-semibold text-slate-500">MSIX Publisher<input name="msixPublisher" defaultValue="" className={`${inputClass} sm:col-span-2`} placeholder="CN=..." /></label>
            <div className="flex flex-wrap items-end gap-2 sm:col-span-2"><SecurityPassword /><button className={primaryButtonClass}>Yayıncı profilini oluştur</button></div>
          </form>
        </li>)}
      </ul>
    </div>

    <div className={cardClass} id="admin-digital-signature-manager">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><ShieldCheck aria-hidden="true" className="size-5 text-violet-300" /> Digital Signature Manager</h3>
      <p className="mt-1 text-sm text-slate-600">Geliştici Ed25519 imzaları ve merkezi BANPAN Developer Digital Signature kayıtları. Her imza, geliştirici ID bilgisi, paket SHA-256 özeti ve yayıncı bilgisiyle ilişkilidir.</p>
      {data.digitalSignatures.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Henüz dijital imza kaydı yok.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[760px] text-left text-xs"><thead className="text-slate-500"><tr><th className="border-b border-white/10 py-2 pr-3 font-bold">Tarih</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Uygulama</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Geliştirici ID</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Tür</th><th className="border-b border-white/10 py-2 pr-3 font-bold">BANPAN anahtarı</th><th className="border-b border-white/10 py-2 pr-3 font-bold">SHA-256</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Durum</th></tr></thead><tbody>{data.digitalSignatures.map((signature) => <tr key={signature.id} className="align-top"><td className="border-b border-white/5 py-2 pr-3 text-slate-500">{formatDateTime(signature.createdAt)}</td><td className="border-b border-white/5 py-2 pr-3 font-semibold text-slate-200">{signature.appName ?? signature.appId ?? '—'}</td><td className="border-b border-white/5 py-2 pr-3 font-mono text-slate-600">{signature.developerId}</td><td className="border-b border-white/5 py-2 pr-3 text-slate-600">{signature.signatureType === 'windows_authenticode' ? 'Windows Authenticode' : 'PWA Ed25519'}</td><td className="border-b border-white/5 py-2 pr-3 font-mono text-slate-600">{signature.banpanKeyId}</td><td className="border-b border-white/5 py-2 pr-3 font-mono text-slate-500">{shortHash(signature.packageSha256, 8)}</td><td className="border-b border-white/5 py-2 pr-3">{signature.verified ? <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800"><Check aria-hidden="true" className="size-3" /> Doğrulandı</span> : <span className="rounded-full bg-rose-50 px-2 py-0.5 font-bold text-rose-800">Doğrulanmadı</span>}</td></tr>)}</tbody></table></div>}
    </div>

    <div className={cardClass} id="admin-key-rotation">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><KeyRound aria-hidden="true" className="size-5 text-slate-300" /> Key Rotation</h3>
      <p className="mt-1 text-sm text-slate-600">Geliştirici Ed25519 anahtar geçmişi. Yeni anahtar kaydı önceki etkin anahtarı otomatik döndürür; iptal edilen anahtarlarla imzalanan paketler güvenlik akışından geçemez.</p>
      {data.developerKeys.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Henüz geliştirici anahtarı yok.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-xs"><thead className="text-slate-500"><tr><th className="border-b border-white/10 py-2 pr-3 font-bold">Geliştirici</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Developer ID</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Parmak izi</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Durum</th><th className="border-b border-white/10 py-2 pr-3 font-bold">Oluşturma</th><th className="border-b border-white/10 py-2 pr-3 font-bold">İşlem</th></tr></thead><tbody>{data.developerKeys.map((key) => <tr key={key.id} className="align-top"><td className="border-b border-white/5 py-2 pr-3 text-slate-300">{key.userName ?? key.userEmail ?? key.userId}</td><td className="border-b border-white/5 py-2 pr-3 font-mono text-slate-600">{key.developerId}</td><td className="border-b border-white/5 py-2 pr-3 font-mono text-[11px] text-slate-500">{shortHash(key.fingerprint, 10)}</td><td className="border-b border-white/5 py-2 pr-3"><span className={`rounded-full px-2 py-0.5 font-bold ${key.status === 'active' ? 'bg-emerald-50 text-emerald-800' : key.status === 'revoked' ? 'bg-rose-50 text-rose-800' : 'bg-white/10 text-slate-300'}`}>{key.status === 'active' ? 'Etkin' : key.status === 'revoked' ? 'İptal' : 'Döndürüldü'}</span></td><td className="border-b border-white/5 py-2 pr-3 text-slate-500">{formatDateTime(key.createdAt)}</td><td className="border-b border-white/5 py-2 pr-3">{key.status === 'active' ? <form action={revokeDeveloperSigningKey} className="flex flex-wrap items-end gap-2"><input type="hidden" name="keyId" value={key.id} /><SecurityPassword /><button className="h-10 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700">Anahtarı iptal et</button></form> : <span className="text-slate-400">—</span>}</td></tr>)}</tbody></table></div>}
    </div>

    <div className={cardClass} id="admin-signing-history">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><ShieldCheck aria-hidden="true" className="size-5 text-slate-300" /> Signing History</h3>
      <p className="mt-1 text-sm text-slate-600">Windows Authenticode işlem geçmişi: servis iş kimliği, imza öncesi/sonrası SHA-256, sertifika, zaman damgası ve doğrulama raporu.</p>
      {data.authenticodeJobs.length === 0 ? <p className="mt-4 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Henüz Authenticode işlemi yok.</p> : <ul className="mt-4 grid gap-3">{data.authenticodeJobs.slice(0, 20).map((job) => <li key={job.id} className="rounded-2xl border border-white/10 p-4 text-xs"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="text-sm font-bold text-slate-100">{job.appName ?? job.fileType.toUpperCase()} · {job.packageFileName}</p><p className="mt-1 text-slate-500">İş #{job.id}{job.serviceJobId ? ` · servis #${job.serviceJobId}` : ''} · tür {job.fileType.toUpperCase()} · oluşturan {job.createdBy}</p><p className="mt-1 text-slate-500">Önce: <span className="font-mono">{shortHash(job.sha256Before, 8)}</span> · Sonra: <span className="font-mono">{shortHash(job.sha256After, 8)}</span></p>{job.certificateSubject && <p className="mt-1 text-slate-500">Sertifika: <span className="font-mono">{job.certificateSubject}</span> · {job.certificateThumbprint}</p>}<p className="mt-1 text-slate-500">Zaman damgası: {job.timestampAuthority || '—'} · {formatDateTime(job.timestampedAt)} · Başlangıç: {formatDateTime(job.startedAt)} · Bitiş: {formatDateTime(job.completedAt)}</p>{job.error && <p className="mt-1 break-words text-rose-700">{job.error}</p>}{job.verifyReport ? <details className="mt-2"><summary className="cursor-pointer font-semibold text-slate-600">Doğrulama raporunu göster</summary><pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-950 p-3 text-[10px] leading-4 text-slate-200">{JSON.stringify(job.verifyReport, null, 2).slice(0, 4000)}</pre></details> : null}</div><span className={`h-fit rounded-full px-3 py-1 font-bold ${job.status === 'signed' ? 'bg-emerald-50 text-emerald-800' : job.status === 'failed' || job.status === 'blocked' ? 'bg-rose-50 text-rose-800' : 'bg-amber-50 text-amber-800'}`}>{jobStatusLabel(job.status)}</span></div></li>)}</ul>}
    </div>

    <div className={cardClass} id="admin-verification-logs">
      <h3 className="flex items-center gap-2 text-xl font-black text-slate-100"><ShieldCheck aria-hidden="true" className="size-5 text-slate-300" /> Verification Logs ve Security Audit</h3>
      <p className="mt-1 text-sm text-slate-600">Dosya güvenlik analizi raporları ve güvenlik denetim kayıtları.</p>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <h4 className="text-sm font-black text-slate-200">Dosya güvenlik analizleri</h4>
          {latestAnalyses.length === 0 ? <p className="mt-2 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Analiz kaydı yok.</p> : <ul className="mt-2 grid gap-2">{latestAnalyses.map((analysis) => <li key={analysis.id} className="rounded-2xl border border-white/10 p-3 text-xs"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold text-slate-100">{analysis.packageFileName} · {analysis.detectedFileType}</p><p className="mt-1 text-slate-500">SHA-256: <span className="font-mono">{shortHash(analysis.sha256, 8)}</span> · {formatDateTime(analysis.createdAt)}</p>{analysis.manifest && typeof analysis.manifest === 'object' && 'publisher' in (analysis.manifest as Record<string, unknown>) ? <p className="mt-1 break-words text-slate-500">Publisher: <span className="font-mono">{String((analysis.manifest as Record<string, unknown>).publisher ?? '—')}</span></p> : null}{analysis.failureReason ? <p className="mt-1 text-rose-700">{analysis.failureReason}</p> : null}<details className="mt-2"><summary className="cursor-pointer font-semibold text-slate-600">Kontrolleri göster ({Array.isArray(analysis.checks) ? analysis.checks.length : 0})</summary><ul className="mt-1 grid gap-1">{(Array.isArray(analysis.checks) ? analysis.checks : []).map((check) => <li key={check.id} className={check.passed ? 'text-emerald-700' : 'text-rose-700'}>{check.passed ? '✓' : '✗'} {check.label}: {check.detail}</li>)}</ul></details></div><span className={`h-fit rounded-full px-2.5 py-1 font-bold ${analysis.passed ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>{analysis.passed ? 'Geçti' : 'Başarısız'}</span></div></li>)}</ul>}
        </div>
        <div>
          <h4 className="text-sm font-black text-slate-200">Güvenlik denetim kayıtları</h4>
          {recentAudits.length === 0 ? <p className="mt-2 rounded-2xl bg-white/5 p-4 text-sm text-slate-500">Denetim kaydı yok.</p> : <ul className="mt-2 grid gap-2">{recentAudits.map((log) => <li key={log.id} className="rounded-2xl border border-white/10 p-3 text-xs"><div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0"><p className="font-bold text-slate-100">{log.action}</p><p className="mt-1 break-words text-slate-600">{log.message}</p><p className="mt-1 text-slate-400">{log.actor}{log.actorId ? ` · ${log.actorId}` : ''} · {log.targetType}{log.targetId ? ` · ${log.targetId}` : ''} · {formatDateTime(log.createdAt)}</p></div><span className={`h-fit rounded-full px-2.5 py-1 font-bold ${log.outcome === 'success' ? 'bg-emerald-50 text-emerald-800' : log.outcome === 'denied' ? 'bg-amber-50 text-amber-800' : 'bg-rose-50 text-rose-800'}`}>{log.outcome === 'success' ? 'Başarılı' : log.outcome === 'denied' ? 'Reddedildi' : 'Başarısız'}</span></div></li>)}</ul>}
        </div>
      </div>
    </div>
  </div>
}
