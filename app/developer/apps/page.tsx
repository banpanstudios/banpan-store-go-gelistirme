import Link from 'next/link'
import { desc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { apps } from '@/lib/db/schema'
import { DeveloperShell } from '@/components/developer-shell'
import { publishApprovedApp } from '@/app/actions/apps'
import { requireDeveloperSession } from '@/lib/developer-session'

const statusLabel = (status: string) => (status === 'pending_review' ? 'İncelemede' : status === 'published' ? 'Yayında' : status === 'rejected' ? 'Reddedildi' : status === 'approved_waiting' ? 'Sertifikalandı · yayın bekliyor' : status === 'scheduled' ? 'Zamanlandı' : 'Taslak')

export default async function DeveloperAppsPage() {
  const { user, storeHomeHref } = await requireDeveloperSession('/developer/apps')
  const ownedApps = await db
    .select({ id: apps.id, name: apps.name, slug: apps.slug, category: apps.category, version: apps.version, status: apps.status, reviewReason: apps.reviewReason, packageFileName: apps.packageFileName, packageFormat: apps.packageFormat, packageSecurityPassed: apps.packageSecurityPassed, packageSignatureVerified: apps.packageSignatureVerified, scheduledPublishAt: apps.scheduledPublishAt })
    .from(apps)
    .where(eq(apps.userId, user.id))
    .orderBy(desc(apps.createdAt))

  return (
    <DeveloperShell email={user.email} storeHomeHref={storeHomeHref} title="Uygulamalarım" description="Gönderdiğin tüm uygulamaların durumunu gör, paketini güncelle veya mağaza sayfasını aç.">
      <section className="dev-card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div><h2>Tüm uygulamalar</h2><p className="dev-sub">{ownedApps.length} uygulama</p></div>
          <Link href="/publish" className="dev-btn">Yeni uygulama ekle</Link>
        </div>
        {ownedApps.length === 0 ? (
          <p className="dev-sub mt-5">Henüz uygulama göndermedin. Paketini yükleyerek başla.</p>
        ) : (
          <ul className="mt-5 grid gap-2">
            {ownedApps.map((app) => (
              <li key={app.id} className="dev-row">
                <span>
                  <b className="block">{app.name}</b>
                  <small className="block text-[#566175]">{app.category} · Sürüm {app.version} · {app.packageFileName || 'Paket yüklenmedi'}</small>
                  <small className="mt-1 block text-xs text-[#566175]">
                    {app.packageSecurityPassed ? 'BANPAN TXT Meta Verifier geçti' : 'Otomatik kontrol bekliyor'} · {app.packageSignatureVerified ? 'İmza doğrulandı' : 'İmza bekliyor'}{app.status === 'scheduled' && app.scheduledPublishAt ? ` · Yayın: ${app.scheduledPublishAt.toLocaleString('tr-TR')}` : ''}
                    {app.status === 'rejected' && app.reviewReason ? ` · Neden: ${app.reviewReason}` : ''}
                  </small>
                </span>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="dev-badge">{statusLabel(app.status)}</span>
                  {app.status === 'approved_waiting' && <form action={publishApprovedApp.bind(null, app.id)}><button className="dev-btn">Şimdi yayınla</button></form>}
                  <Link href={`/publish?appId=${app.id}`} className="dev-btn dev-btn-outline">Düzenle</Link>
                  {app.status === 'published' && <Link href={`/apps/${app.slug}`} className="dev-btn dev-btn-outline">Mağazada gör</Link>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </DeveloperShell>
  )
}
