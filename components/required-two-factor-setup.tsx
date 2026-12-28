'use client'

import { useState } from 'react'
import { TwoFactorSettings } from '@/components/two-factor-settings'
import { authClient } from '@/lib/auth-client'
import { useRouter } from 'next/navigation'

export function RequiredTwoFactorSetup({ returnTo }: { returnTo: string }) {
  const router = useRouter()
  const [pendingAction, setPendingAction] = useState<'another-account' | 'store-sign-in' | null>(null)
  const [exitError, setExitError] = useState('')

  async function leave(destination: string, action: 'another-account' | 'store-sign-in') {
    setPendingAction(action)
    setExitError('')
    try {
      const result = await authClient.signOut()
      if (result.error) {
        setExitError('Oturum kapatılamadı. Biraz sonra yeniden deneyin.')
        setPendingAction(null)
        return
      }
      window.location.assign(destination)
    } catch {
      setExitError('Oturum kapatılamadı. Biraz sonra yeniden deneyin.')
      setPendingAction(null)
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0b0c10] px-5 py-10 text-white">
      <section className="w-full max-w-3xl rounded-3xl border border-white/10 bg-[#17181e] p-6 shadow-2xl sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go · Zorunlu hesap güvenliği</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Authenticator uygulamanı bağla</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Hesabını kullanmaya devam etmek için doğrulama uygulamasını bir kez kurup 6 haneli kodla onayla. Sonraki girişlerde kod sorulacak.</p>
        <TwoFactorSettings initialEnabled={false} onEnabled={() => { router.replace(returnTo); router.refresh() }} />

        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="text-sm leading-6 text-zinc-400">Bu hesabı bağlamak istemiyorsan oturumu kapatıp farklı bir hesapla giriş yapabilir veya mağaza girişine dönebilirsin.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void leave('/sign-in', 'another-account')}
              disabled={pendingAction !== null}
              className="min-h-11 rounded-xl border border-[#58c8f4]/40 bg-[#58c8f4]/10 px-4 py-3 text-sm font-bold text-[#8ce1ff] transition hover:bg-[#58c8f4]/20 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58c8f4] disabled:cursor-wait disabled:opacity-60"
            >
              {pendingAction === 'another-account' ? 'Oturum kapatılıyor…' : 'Başka hesapla giriş yapın'}
            </button>
            <button
              type="button"
              onClick={() => void leave('/', 'store-sign-in')}
              disabled={pendingAction !== null}
              className="min-h-11 rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-[#d6e0e6] transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58c8f4] disabled:cursor-wait disabled:opacity-60"
            >
              {pendingAction === 'store-sign-in' ? 'Yönlendiriliyor…' : 'Mağaza girişine dön'}
            </button>
          </div>
          {exitError && <p role="alert" className="mt-4 rounded-xl border border-rose-300/20 bg-rose-300/5 px-4 py-3 text-sm leading-6 text-rose-100">{exitError}</p>}
        </div>
      </section>
    </main>
  )
}
