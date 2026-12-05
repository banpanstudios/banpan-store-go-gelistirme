'use client'

import { TwoFactorSettings } from '@/components/two-factor-settings'
import { useRouter } from 'next/navigation'

export function RequiredTwoFactorSetup({ returnTo }: { returnTo: string }) {
  const router = useRouter()

  return (
    <main className="grid min-h-screen place-items-center bg-[#0b0c10] px-5 py-10 text-white">
      <section className="w-full max-w-3xl rounded-3xl border border-white/10 bg-[#17181e] p-6 shadow-2xl sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go · Zorunlu hesap güvenliği</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Authenticator uygulamanı bağla</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Hesabını kullanmaya devam etmek için doğrulama uygulamasını bir kez kurup 6 haneli kodla onayla. Sonraki girişlerde kod sorulacak.</p>
        <TwoFactorSettings initialEnabled={false} onEnabled={() => { router.replace(returnTo); router.refresh() }} />
      </section>
    </main>
  )
}
