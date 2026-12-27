'use client'

import { useState } from 'react'
import { saveDeveloperSigningPublicKey } from '@/app/actions/settings'
import { createEncryptedDeveloperKey } from '@/lib/package-signing-client'
import { KeyRound, ShieldCheck, Download } from 'lucide-react'

export function DeveloperSigningKey({ initialPublicKey }: { initialPublicKey: string | null }) {
  const [publicKey, setPublicKey] = useState(initialPublicKey ?? '')
  const [passphrase, setPassphrase] = useState('')
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function createKeyPair() {
    setPending(true)
    setNotice('')
    setError('')
    try {
      const pair = await createEncryptedDeveloperKey(passphrase)
      const formData = new FormData()
      formData.set('signingPublicKey', pair.publicKeyPem)
      await saveDeveloperSigningPublicKey(formData)
      setPublicKey(pair.publicKeyPem)
      const blobUrl = URL.createObjectURL(new Blob([pair.encryptedPrivateKey], { type: 'application/json' }))
      const anchor = document.createElement('a')
      anchor.href = blobUrl
      anchor.download = 'banpan-developer-private-key.json'
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
      setPassphrase('')
      setNotice(publicKey ? 'Yeni açık anahtar kaydedildi; önceki etkin anahtar döndürüldü ve şifreli yeni özel anahtar yedeği indirildi. Yedeği ve parolasını ayrı, güvenli yerlerde sakla.' : 'Açık anahtar hesabına kaydedildi; şifreli özel anahtar yedeği indirildi. Yedeği ve parolasını ayrı, güvenli yerlerde sakla.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Anahtar çifti oluşturulamadı.')
    } finally {
      setPending(false)
    }
  }

  return <section className="mt-5 rounded-[2rem] border border-[#dce8d7] bg-white p-6 sm:p-8">
    <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf5e9] text-[#547447]"><KeyRound aria-hidden="true" /></span><div><h2 className="text-xl font-bold">Geliştirici paket imzası</h2><p className="mt-1 text-sm leading-6 text-[#667263]">Ed25519 anahtarınla paketlerini imzala. Sunucu yalnızca açık anahtarı tutar; özel anahtar bu cihazda üretilip şifreli dosya olarak indirilir.</p></div></div>
    <div className="mt-5 rounded-xl border border-[#e4ebdf] bg-[#f8faf6] p-4"><p className="flex items-center gap-2 text-sm font-bold text-[#33452e]"><ShieldCheck aria-hidden="true" className="size-4" />{publicKey ? 'Açık anahtar kayıtlı' : 'Henüz geliştirici anahtarı yok'}</p>{publicKey && <details className="mt-3"><summary className="cursor-pointer text-xs font-semibold text-[#547447]">Kayıtlı açık anahtarı göster</summary><pre className="mt-2 max-h-32 overflow-auto whitespace-pre-wrap break-all text-[10px] leading-4 text-[#667263]">{publicKey}</pre></details>}</div>
    <label className="mt-5 grid gap-2 text-sm font-semibold">Özel anahtar yedeği için parola<input type="password" autoComplete="new-password" minLength={12} maxLength={200} value={passphrase} onChange={(event) => setPassphrase(event.target.value)} className="h-11 rounded-xl border border-[#dce8d7] px-3 font-normal outline-none focus:border-[#547447]" placeholder="En az 12 karakter" /><span className="text-xs font-normal leading-5 text-[#667263]">Bu parola yalnızca tarayıcıda kullanılır; BANPAN sunucusuna gönderilmez.</span></label>
    {error && <p role="alert" className="mt-4 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
    {notice && <p role="status" className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">{notice}</p>}
    <button type="button" onClick={() => void createKeyPair()} disabled={pending || passphrase.length < 12} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1d281d] px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"><Download aria-hidden="true" className="size-4" />{pending ? 'Anahtar hazırlanıyor…' : publicKey ? 'Anahtarı döndür ve yedekle' : 'Anahtar üret ve yedekle'}</button>
    <p className="mt-3 text-xs leading-5 text-[#667263]">Yeni anahtar yalnızca sonraki paketlerde kullanılır. Özel anahtar dosyası kaybolursa yeni anahtar üretip açık anahtarı değiştirmen gerekir.</p>
  </section>
}
