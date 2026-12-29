import Link from 'next/link'
import { AuthForm } from '@/components/auth-form'
import { AuthVideoShell } from '@/components/auth-video-shell'
import { getStoreHomeHref, getStoreSignInHref } from '@/lib/portal-links'

export default async function DeveloperLoginPage() {
  const storeHomeHref = await getStoreHomeHref()
  const storeSignInHref = await getStoreSignInHref()

  return (
    <AuthVideoShell
      homeHref={storeHomeHref}
      title="BANPAN iş ortağı merkezi"
      eyebrow="BANPAN Developer"
      copy="Uygulamalarını yükle, incelemeyi takip et, yayıncı profilini ve reklamlarını tek yerden yönet."
      points={['Uygulama ve oyun gönderimi', 'İnceleme ve sertifikasyon takibi', 'Yayıncı kimliği ve imza anahtarları']}
    >
      <section className="auth-video-card" aria-labelledby="devlogin-title">
        <Link href={storeSignInHref} className="auth-card-link mb-4 inline-flex text-xs font-bold">← Kullanıcı girişine dön</Link>
        <p className="auth-card-badge"><span aria-hidden="true" /> Geliştirici merkezi</p>
        <h2 id="devlogin-title" className="text-3xl font-black tracking-[-.04em] text-white">Geliştirici girişi</h2>
        <p className="mt-2 text-sm font-medium leading-6 text-white/75">Hesabınızla oturum açın. Kişisel hesap yerine ayrı bir geliştirici hesabı kullanmanız önerilir.</p>
        <div className="mt-6"><AuthForm mode="sign-in" redirectTo="/developer/panel" tone="glass" /></div>
        <p className="mt-5 text-center text-sm text-white/75">Henüz başvurmadınız mı? <Link href="/developer" className="auth-card-link font-bold">Geliştirici ol</Link></p>
      </section>
    </AuthVideoShell>
  )
}
