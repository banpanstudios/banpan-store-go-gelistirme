'use client'

import { TwoFactorSettings } from '@/components/two-factor-settings'
import { PatternSettings } from '@/components/pattern-settings'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

const actionClass = 'inline-flex min-h-11 items-center rounded-xl px-4 py-3 text-sm transition focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#58c8f4]'

export function RequiredTwoFactorSetup({ returnTo }: { returnTo: string }) {
  const router = useRouter()
  const [method, setMethod] = useState<'pattern' | 'totp'>('pattern')

  function complete() {
    router.replace(returnTo)
    router.refresh()
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0b0c10] px-5 py-10 text-white">
      <section className="w-full max-w-3xl rounded-3xl border border-white/10 bg-[#17181e] p-6 shadow-2xl sm:p-9">
        <p className="text-xs font-bold uppercase tracking-[.16em] text-[#58c8f4]">BANPAN Store Go · Zorunlu hesap güvenliği</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight">Hesap güvenliğini tamamla</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">
          Hesabını kullanmaya devam etmek için ikinci bir doğrulama yöntemi seç: 9 noktalı desen veya Google / Microsoft Authenticator kodu. İstediğin zaman diğerini de ekleyip ikisini birlikte kullanabilirsin.
        </p>

        <div role="tablist" aria-label="Doğrulama yöntemi seçimi" className="mt-6 grid gap-2 rounded-2xl border border-white/10 bg-[#101116] p-1.5 sm:grid-cols-2">
          <button
            type="button"
            role="tab"
            aria-selected={method === 'pattern'}
            onClick={() => setMethod('pattern')}
            className={`min-h-11 rounded-xl px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58c8f4]/50 ${
              method === 'pattern' ? 'bg-[#087da8] text-white' : 'text-[#aab6c2] hover:bg-white/5'
            }`}
          >
            Desen (9 nokta)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={method === 'totp'}
            onClick={() => setMethod('totp')}
            className={`min-h-11 rounded-xl px-4 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#58c8f4]/50 ${
              method === 'totp' ? 'bg-[#087da8] text-white' : 'text-[#aab6c2] hover:bg-white/5'
            }`}
          >
            Authenticator uygulaması
          </button>
        </div>

        {method === 'pattern' ? (
          <PatternSettings initialEnabled={false} onEnabled={complete} showHeading={false} />
        ) : (
          <TwoFactorSettings initialEnabled={false} onEnabled={complete} />
        )}

        <div className="mt-8 border-t border-white/10 pt-6">
          <p className="text-sm leading-6 text-zinc-400">Bu hesabı bağlamak istemiyorsan oturumu kapatıp farklı bir hesapla giriş yapabilir veya mağaza girişine dönebilirsin.</p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href="/auth/exit?to=signin"
              className={`${actionClass} border border-[#58c8f4]/40 bg-[#58c8f4]/10 font-bold text-[#8ce1ff] hover:bg-[#58c8f4]/20`}
            >
              Başka hesapla giriş yapın
            </a>
            <a
              href="/auth/exit?to=store"
              className={`${actionClass} border border-white/15 font-semibold text-[#d6e0e6] hover:bg-white/5`}
            >
              Mağaza girişine dön
            </a>
          </div>
        </div>
      </section>
    </main>
  )
}
