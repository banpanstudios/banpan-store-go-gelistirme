'use client'

import { useState } from 'react'
import { authClient } from '@/lib/auth-client'
import { CircleHelp, LockKeyhole, ShieldAlert } from 'lucide-react'

export function AccountAccessNotice({ isClosed, reason }: { isClosed: boolean; reason: string | null }) {
  const [isSigningOut, setIsSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')

  async function signOut() {
    setIsSigningOut(true)
    setSignOutError('')
    try {
      const result = await authClient.signOut()
      if (result.error) {
        setSignOutError('Oturum kapatılamadı. Biraz sonra yeniden deneyin.')
        setIsSigningOut(false)
        return
      }
      window.location.assign('/sign-out')
    } catch {
      setSignOutError('Oturum kapatılamadı. Biraz sonra yeniden deneyin.')
      setIsSigningOut(false)
    }
  }
  const status = isClosed ? 'Hesap kapalı' : 'Hesap askıda'
  return (
    <main className="account-hold min-h-screen overflow-hidden px-5 py-12 text-white sm:grid sm:place-items-center sm:px-8" data-account-status>
      <section className="account-hold-card relative mx-auto w-full max-w-2xl overflow-hidden rounded-[2rem] border border-white/10 bg-[#11151c] p-7 shadow-2xl shadow-black/30 sm:p-10">
        <div className="account-hold-sweep" aria-hidden="true" />
        <div className="account-hold-orbit account-hold-orbit-one" aria-hidden="true" />
        <div className="account-hold-orbit account-hold-orbit-two" aria-hidden="true" />
        <div className="relative">
          <span className="account-hold-icon mb-6 flex size-16 items-center justify-center rounded-2xl border border-[#f28c8c]/30 bg-[#f28c8c]/10 text-[#ffb1a9]" aria-hidden="true">
            {isClosed ? <LockKeyhole className="size-7" /> : <ShieldAlert className="size-7" />}
          </span>
          <p className="text-xs font-bold uppercase tracking-[.2em] text-[#79d9f2]">BANPAN hesap güvenliği</p>
          <h1 className="mt-3 text-balance text-3xl font-black tracking-tight sm:text-4xl">{status}</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-[#c3cbd3]">Hesabınız hesap güvenliği nedeni ile durdurulmuştur. Açıklamaları ve gereknleri okumak isterseniz altta yer verilmiştir.</p>
          <div className="account-hold-reason mt-7 rounded-2xl border border-white/10 bg-white/[.04] p-5">
            <p className="text-xs font-bold uppercase tracking-[.14em] text-[#8fa0ae]">Yönetici gerekçesi</p>
            <p className="mt-2 text-base leading-7 text-white">{reason || 'Hesabınız mağaza güvenliği tarafınca kısıtlanmıştır.'}</p>
          </div>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="mailto:support@banpansoftware.com?subject=Hesap%20durumu%20hakk%C4%B1nda" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#67d2ee] px-4 py-3 text-sm font-bold text-[#07151c] transition hover:bg-[#9be8fa] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#67d2ee]">
              <CircleHelp aria-hidden="true" className="size-4" /> Desteğe başvurun.
            </a>
            <button type="button" onClick={() => void signOut()} disabled={isSigningOut} className="rounded-xl border border-white/15 px-4 py-3 text-sm font-semibold text-[#d6e0e6] transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#67d2ee] disabled:cursor-wait disabled:opacity-60">{isSigningOut ? 'Oturum kapatılıyor…' : 'Oturumu kapat'}</button>
          </div>
          {signOutError && <p role="alert" className="mt-4 text-sm text-[#ffb1a9]">{signOutError}</p>}
          <p className="mt-6 text-xs leading-5 text-[#8997a3]">Hatalı işlem olduğunu düşünüyorsanız bunu bizlere bildirin aksi takdirde hesabınız 3 iş günü içerisinde kapatılacaktır. Bu işlem geri alınamaz.</p>
        </div>
      </section>
    </main>
  )
}
