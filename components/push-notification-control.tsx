'use client'

import { useEffect, useState } from 'react'
import { BellRing } from 'lucide-react'

function decodeVapidKey(key: string) {
  const padding = '='.repeat((4 - key.length % 4) % 4)
  const base64 = (key + padding).replace(/-/g, '+').replace(/_/g, '/')
  return Uint8Array.from(window.atob(base64), (character) => character.charCodeAt(0))
}

export function PushNotificationControl() {
  const [supported, setSupported] = useState(false)
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return
    setSupported(true)
    void navigator.serviceWorker.register('/sw.js').then((registration) => registration.pushManager.getSubscription()).then((subscription) => setSubscribed(Boolean(subscription))).catch(() => setMessage('Bu tarayıcıda web push hazırlanamadı.'))
  }, [])

  async function toggleSubscription() {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const registration = await navigator.serviceWorker.ready
      const current = await registration.pushManager.getSubscription()
      if (current) {
        const response = await fetch('/api/push/subscription', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: current.endpoint }) })
        if (!response.ok) throw new Error('Bildirim aboneliği kapatılamadı.')
        await current.unsubscribe()
        setSubscribed(false)
        setMessage('Cihaz bildirimleri kapatıldı.')
      } else {
        const permission = await Notification.requestPermission()
        if (permission !== 'granted') throw new Error('Tarayıcı bildirime izin vermedi.')
        const keyResponse = await fetch('/api/push/key')
        if (!keyResponse.ok) throw new Error('Web push anahtarı kullanılamıyor.')
        const { publicKey } = await keyResponse.json() as { publicKey: string }
        const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(publicKey) })
        const response = await fetch('/api/push/subscription', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(subscription) })
        if (!response.ok) {
          await subscription.unsubscribe()
          throw new Error('Cihaz bildirimleri kaydedilemedi.')
        }
        setSubscribed(true)
        setMessage('Cihaz bildirimleri açıldı.')
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Bildirim ayarı güncellenemedi.')
    } finally {
      setBusy(false)
    }
  }

  if (!supported) return null
  return <div className="flex flex-wrap items-center gap-2">
    <button type="button" onClick={toggleSubscription} disabled={busy} aria-pressed={subscribed} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#34353d] bg-[#17181e] px-3 text-xs font-bold text-[#e4e4e7] transition hover:bg-[#202127] disabled:opacity-60">
      <BellRing className="size-4" aria-hidden="true" />{busy ? 'Güncelleniyor…' : subscribed ? 'Push açık' : 'Cihaz bildirimlerini aç'}
    </button>
    {message && <span role="status" className="text-xs text-[#a1a1aa]">{message}</span>}
  </div>
}
