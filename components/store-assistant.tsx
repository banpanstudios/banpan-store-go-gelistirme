'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { MessageCircle, Send, Sparkles, Volume2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'

const suggestions = ['Crex nasıl kazanılır?', 'Oyunları nerede bulurum?', 'Uygulama nasıl indirilir?']

export function StoreAssistant() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/store-assistant' }), [])
  const conversationRef = useRef<HTMLDivElement>(null)
  const { messages, sendMessage, status, error } = useChat({ transport })

  useEffect(() => {
    if (isOpen) conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: 'smooth' })
  }, [isOpen, messages, status])
  const isSending = status === 'submitted' || status === 'streaming'

  function sendPrompt(value: string) {
    const text = value.trim()
    if (!text || isSending) return
    sendMessage({ text })
    setInput('')
  }

  function speakResponse(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'tr-TR'
    window.speechSynthesis.speak(utterance)
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sendPrompt(input)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== 'Enter') return
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3 sm:bottom-7 sm:right-7">
      <section id="store-assistant-panel" hidden={!isOpen} role="dialog" aria-modal="false" aria-labelledby="store-assistant-title" style={{ display: isOpen ? 'flex' : 'none' }} className="flex h-[min(75vh,38rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-white/10 bg-[#111217] text-zinc-100 shadow-[0_24px_80px_rgba(0,0,0,.6)]">
        <header className="flex items-center justify-between border-b border-white/10 bg-[#17191f] px-4 py-3.5">
          <div className="flex items-center gap-3"><span className="assistant-avatar assistant-avatar-header"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Image%202026-12-04%20at%2010.57.13%20PM-fTbUriKHbMRTgI6FtcSDvbqw9Xd5cr.jpeg" alt="Mavi çiçek desenli kıyafetiyle 3D mağaza yardımcısı" /></span><div><h2 id="store-assistant-title" className="text-sm font-bold text-white">LİSA · Mağaza yardımcısı</h2><p className="mt-0.5 flex items-center gap-1.5 text-xs text-zinc-400"><Sparkles aria-hidden="true" className="size-3 text-[#72dbff]" /> Buradayım, nasıl yardımcı olayım?</p></div></div>
          <button type="button" aria-label="Mağaza yardımcısını kapat" onClick={() => setIsOpen(false)} className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"><X aria-hidden="true" className="size-4" /></button>
        </header>

        <div ref={conversationRef} role="log" aria-label="Mağaza yardımcısı konuşması" aria-live="polite" className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          {messages.length === 0 && <div className="my-auto flex flex-col items-center text-center"><span className="assistant-avatar assistant-avatar-welcome"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Image%202026-12-04%20at%2010.57.13%20PM-fTbUriKHbMRTgI6FtcSDvbqw9Xd5cr.jpeg" alt="LİSA, BANPAN mağaza yardımcısı" /></span><span className="assistant-greeting mt-4 rounded-2xl border border-[#72dbff]/20 bg-[#103446]/60 px-4 py-3 text-left text-sm leading-6 text-zinc-100">Merhaba! Ben LİSA. Mağazada aradığını birlikte bulalım.</span><h3 className="mt-4 text-base font-bold text-white">Mağazada ne arıyorsun?</h3><p className="mt-2 max-w-[17rem] text-sm leading-6 text-zinc-400">Oyunlar, uygulamalar, indirmeler ve Crex puanları hakkında sor.</p><div className="mt-5 flex flex-wrap justify-center gap-2">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendPrompt(suggestion)} disabled={isSending} className="rounded-full border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300 transition hover:border-[#72dbff]/40 hover:text-white disabled:opacity-50">{suggestion}</button>)}</div></div>}
          {messages.map((message) => {
            const responseText = message.parts.filter((part) => part.type === 'text').map((part) => part.text).join(' ')
            return <article key={message.id} className={`flex max-w-[94%] items-start gap-2.5 text-sm leading-6 ${message.role === 'user' ? 'self-end flex-row-reverse' : 'self-start'}`}>
              {message.role === 'assistant' && <span className="assistant-avatar assistant-avatar-message"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Image%202026-12-04%20at%2010.57.13%20PM-fTbUriKHbMRTgI6FtcSDvbqw9Xd5cr.jpeg" alt="" /></span>}
              <div className={`min-w-0 rounded-2xl px-3.5 py-2.5 ${message.role === 'user' ? 'rounded-br-md bg-[#126284] text-white' : 'rounded-bl-md border border-white/10 bg-[#1a1b21] text-zinc-200'}`}>
                <span className="sr-only">{message.role === 'user' ? 'Sen: ' : 'LİSA: '}</span>{message.parts.map((part, index) => part.type === 'text' ? <span key={`${message.id}-${index}`} className="whitespace-pre-wrap">{part.text}</span> : null)}
                {message.role === 'assistant' && responseText && <button type="button" onClick={() => speakResponse(responseText)} className="mt-2 inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-[#8ce1ff] transition hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#72dbff]"><Volume2 aria-hidden="true" className="size-3.5" /> Sesli dinle</button>}
              </div>
            </article>
          })}
          {status === 'submitted' && <p className="self-start rounded-full bg-white/5 px-3 py-1.5 text-xs text-zinc-400">Yanıt hazırlanıyor…</p>}
          {error && <p role="status" className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs leading-5 text-rose-200">Şu an yanıt veremiyorum. Biraz sonra yeniden deneyebilirsin.</p>}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 bg-[#17191f] p-3">
          <label htmlFor="store-assistant-input" className="sr-only">Mağaza yardımcısına mesaj yaz</label>
          <input id="store-assistant-input" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={handleKeyDown} maxLength={1500} disabled={isSending} placeholder="Bir şey sor…" autoComplete="off" className="h-11 min-w-0 flex-1 rounded-xl border border-white/10 bg-[#0d0e12] px-3 text-sm text-white outline-none placeholder:text-zinc-500 focus:border-[#72dbff]/60 disabled:opacity-60" />
          <button type="submit" aria-label="Mesajı gönder" disabled={!input.trim() || isSending} className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-[#45c8f5] text-[#07121a] transition hover:bg-[#78d8fb] disabled:cursor-not-allowed disabled:opacity-40"><Send aria-hidden="true" className="size-4" /></button>
        </form>
      </section>
      <button type="button" aria-expanded={isOpen} aria-controls="store-assistant-panel" aria-label={isOpen ? 'LİSA mağaza yardımcısını kapat' : 'LİSA mağaza yardımcısını aç'} onClick={() => setIsOpen((current) => !current)} className="assistant-launcher flex min-h-14 items-center gap-2.5 rounded-full border border-[#7cdefb]/30 bg-[#45c8f5] py-1.5 pl-1.5 pr-5 text-sm font-bold text-[#07121a] shadow-[0_10px_34px_rgba(69,200,245,.24)] transition hover:bg-[#78d8fb]"><span className="assistant-avatar assistant-avatar-launcher"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Image%202026-12-04%20at%2010.57.13%20PM-fTbUriKHbMRTgI6FtcSDvbqw9Xd5cr.jpeg" alt="" /></span><span>LİSA ile konuş</span><MessageCircle aria-hidden="true" className="size-4" /></button>
    </div>
  )
}
