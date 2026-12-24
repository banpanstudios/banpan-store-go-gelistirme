'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport } from 'ai'
import { ArrowDown, ArrowLeft, Maximize2, MessageCircle, Mic, Mic2, Send, Sparkles, Volume2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'

const suggestions = ['Crex nasıl kazanılır?', 'Oyunları nerede bulurum?', 'Uygulama nasıl indirilir?']

type LisaMessage = { type: 'lisa:speak'; text: string } | { type: 'lisa:unlock' }
type VoiceRecognition = {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: ((event: { error: string }) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}
type VoiceRecognitionConstructor = new () => VoiceRecognition

export function StoreAssistant() {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [avatarReady, setAvatarReady] = useState(false)
  const [audioNotice, setAudioNotice] = useState('')
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef<VoiceRecognition | null>(null)
  const voiceDraftRef = useRef('')
  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/store-assistant' }), [])
  const conversationRef = useRef<HTMLDivElement>(null)
  const frameRef = useRef<HTMLIFrameElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const lastSpokenId = useRef('')
  const { messages, sendMessage, status, error } = useChat({ transport })
  const isSending = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    if (isOpen) {
      conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: 'smooth' })
      if (window.matchMedia('(min-width: 821px)').matches) inputRef.current?.focus()
    }
  }, [isOpen, messages, status])

  useEffect(() => {
    function handleAudioMessage(event: MessageEvent) {
      if (event.source !== frameRef.current?.contentWindow || event.origin !== window.location.origin || !event.data || typeof event.data !== 'object') return
      if (event.data.type === 'lisa:audio-error') setAudioNotice(event.data.reason === 'unsupported' ? 'Bu tarayıcı sesli okumayı desteklemiyor.' : 'Tarayıcı otomatik sesi engelledi. Yanıtı yeniden seslendir düğmesine bas.')
      if (event.data.type === 'lisa:audio-warning') setAudioNotice('Türkçe ses bulunamadı; cihazın varsayılan sesi deneniyor.')
      if (event.data.type === 'lisa:audio-status' && event.data.status === 'speaking') setAudioNotice('')
    }
    window.addEventListener('message', handleAudioMessage)
    return () => window.removeEventListener('message', handleAudioMessage)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  useEffect(() => {
    if (status !== 'ready' || !autoSpeak || !avatarReady) return
    const lastAssistantMessage = [...messages].reverse().find((message) => message.role === 'assistant')
    if (!lastAssistantMessage || lastSpokenId.current === lastAssistantMessage.id) return
    const text = lastAssistantMessage.parts.filter((part) => part.type === 'text').map((part) => part.text).join(' ').trim()
    if (!text) return
    lastSpokenId.current = lastAssistantMessage.id
    const message: LisaMessage = { type: 'lisa:speak', text: text.slice(0, 1500) }
    frameRef.current?.contentWindow?.postMessage(message, window.location.origin)
  }, [autoSpeak, avatarReady, messages, status])

  function unlockAudio() {
    if (avatarReady) frameRef.current?.contentWindow?.postMessage({ type: 'lisa:unlock' } satisfies LisaMessage, window.location.origin)
  }

  function speakResponse(text: string) {
    if (avatarReady) {
      unlockAudio()
      frameRef.current?.contentWindow?.postMessage({ type: 'lisa:speak', text: text.slice(0, 1500) }, window.location.origin)
    }
  }

  function sendPrompt(value: string) {
    const text = value.trim()
    if (!text || isSending) return
    unlockAudio()
    sendMessage({ text })
    setInput('')
  }

  function toggleVoiceInput() {
    if (isListening) {
      recognitionRef.current?.stop()
      return
    }
    const browserWindow = window as Window & { SpeechRecognition?: VoiceRecognitionConstructor; webkitSpeechRecognition?: VoiceRecognitionConstructor }
    const Recognition = browserWindow.SpeechRecognition ?? browserWindow.webkitSpeechRecognition
    if (!Recognition) {
      setAudioNotice('Bu tarayıcı ses tanımayı desteklemiyor. Mesajını yazarak gönderebilirsin.')
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'tr-TR'
    recognition.interimResults = true
    recognition.maxAlternatives = 1
    voiceDraftRef.current = ''
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results).map((result) => result[0]?.transcript ?? '').join(' ').trim()
      voiceDraftRef.current = transcript
      setInput(transcript)
      setAudioNotice('Seni dinliyorum…')
    }
    recognition.onerror = (event) => {
      setIsListening(false)
      setAudioNotice(event.error === 'not-allowed' ? 'Ses girişi izni verilmedi. Tarayıcı izinlerini kontrol et.' : 'Ses anlaşılamadı. Yeniden deneyebilir veya yazarak gönderebilirsin.')
    }
    recognition.onend = () => {
      setIsListening(false)
      recognitionRef.current = null
      const transcript = voiceDraftRef.current
      if (transcript) sendPrompt(transcript)
    }
    recognitionRef.current = recognition
    unlockAudio()
    setAudioNotice('Seni dinliyorum…')
    try {
      recognition.start()
      setIsListening(true)
    } catch {
      recognitionRef.current = null
      setIsListening(false)
      setAudioNotice('Mikrofon başlatılamadı. Mikrofon iznini ve tarayıcı ayarlarını kontrol et.')
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    sendPrompt(input)
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return
    event.preventDefault()
    event.currentTarget.form?.requestSubmit()
  }

  return <>
    {isOpen && <div className="lisa-fullscreen" role="dialog" aria-modal="true" aria-labelledby="lisa-title">
      <header className="lisa-topbar">
        <div className="flex items-center gap-3">
          <span className="lisa-live-indicator" aria-hidden="true" />
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#a1a1aa]">BANPAN Store Go · Canlı destek</p><h2 id="lisa-title" className="text-base font-bold text-white">LİSA ile konuş</h2></div>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-pressed={autoSpeak} onClick={() => { unlockAudio(); setAutoSpeak((value) => !value) }} className="lisa-toolbar-button"><Volume2 aria-hidden="true" /> <span>{autoSpeak ? 'Ses açık' : 'Ses kapalı'}</span></button>
          <button type="button" aria-label="Lisa asistanını kapat" onClick={() => setIsOpen(false)} className="lisa-toolbar-button lisa-close-button"><X aria-hidden="true" /><span>Kapat</span></button>
        </div>
      </header>

      <div className="lisa-workspace">
        <section className="lisa-avatar-stage" aria-label="LİSA konuşan animasyonlu avatar">
          <div className="lisa-avatar-heading"><Sparkles aria-hidden="true" /><span>Merhaba, ben Lisa</span></div>
          <iframe ref={frameRef} title="Lisa konuşan avatar animasyonu" src="/lisa-avatar.html" onLoad={() => setAvatarReady(true)} className="lisa-avatar-frame" />
          <p className="lisa-avatar-caption" aria-live="polite"><Mic2 aria-hidden="true" /> {audioNotice || 'Yanıtlar sesli okunur; tarayıcının ses ayarı etkilidir.'}</p>
        </section>

        <section className="lisa-chat-panel" aria-label="Lisa ile sohbet">
          <div className="lisa-chat-intro"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Mağaza yardımcısı</p><h3 className="mt-2 text-2xl font-bold text-white">Nasıl yardımcı olayım?</h3><p className="mt-2 text-sm leading-6 text-[#a1a1aa]">Uygulamalar, oyunlar, indirmeler ve Crex hakkında sorularını yanıtlayayım.</p></div>
          <div ref={conversationRef} role="log" aria-label="Lisa ve kullanıcı arasındaki konuşma" aria-live="polite" className="lisa-conversation">
            {messages.length === 0 && <div className="lisa-suggestions">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendPrompt(suggestion)} disabled={isSending}>{suggestion}<ArrowDown aria-hidden="true" /></button>)}</div>}
            {messages.map((message) => {
              const responseText = message.parts.filter((part) => part.type === 'text').map((part) => part.text).join(' ')
              return <article key={message.id} className={`lisa-message ${message.role === 'user' ? 'lisa-message-user' : 'lisa-message-assistant'}`}>
                <p className="lisa-message-label">{message.role === 'user' ? 'Sen' : 'LİSA'}</p>
                <div className="lisa-message-bubble">{message.parts.map((part, index) => part.type === 'text' ? <span key={`${message.id}-${index}`} className="whitespace-pre-wrap">{part.text}</span> : null)}</div>
                {message.role === 'assistant' && responseText && <button type="button" onClick={() => speakResponse(responseText)} className="lisa-replay-button"><Volume2 aria-hidden="true" /> Yanıtı seslendir</button>}
              </article>
            })}
            {isSending && <p role="status" className="lisa-typing"><span className="lisa-typing-dots" aria-hidden="true"><i /><i /><i /></span> Lisa yanıtını hazırlıyor…</p>}
            {error && <p role="alert" className="lisa-error">Şu an yanıt veremiyorum. Biraz sonra yeniden deneyebilir ya da mağaza yardım sayfasına bakabilirsin.</p>}
          </div>

          <form onSubmit={handleSubmit} className="lisa-composer">
            <label htmlFor="store-assistant-input" className="sr-only">LİSA&apos;ya mesaj yaz</label>
            <textarea ref={inputRef} id="store-assistant-input" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={handleKeyDown} maxLength={1500} disabled={isSending} rows={2} placeholder="Lisa&apos;ya bir şey sor…" autoComplete="off" />
            <button type="button" aria-label={isListening ? 'Sesli girişi durdur' : 'Sesli mesajla konuş'} aria-pressed={isListening} onClick={toggleVoiceInput} disabled={isSending} className={isListening ? 'lisa-voice-button is-listening' : 'lisa-voice-button'}><Mic aria-hidden="true" /></button>
            <button type="submit" aria-label="Mesajı gönder" disabled={!input.trim() || isSending}><Send aria-hidden="true" /></button>
          </form>
          <p className="sr-only" aria-live="polite">{audioNotice}</p>
          <p className="lisa-privacy-note">Mesajlar mağaza yardımı içindir. Şifre veya ödeme bilgisi paylaşma.</p>
        </section>
      </div>
      <span className="sr-only">Escape tuşuyla kapat.</span>
    </div>}

    <button type="button" aria-expanded={isOpen} aria-label={isOpen ? 'LİSA asistanını kapat' : 'LİSA ile tam ekranda konuş'} onClick={() => setIsOpen((current) => !current)} className="assistant-launcher fixed bottom-5 right-5 z-40 flex min-h-14 items-center gap-2.5 rounded-full border border-[#7cdefb]/30 bg-[#45c8f5] py-1.5 pl-1.5 pr-5 text-sm font-bold text-[#07121a] shadow-[0_10px_34px_rgba(69,200,245,.24)] transition hover:bg-[#78d8fb]">
      <span className="assistant-avatar assistant-avatar-launcher"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/WhatsApp%20Image%202026-12-04%20at%2010.57.13%20PM-fTbUriKHbMRTgI6FtcSDvbqw9Xd5cr.jpeg" alt="" /></span>
      <span>LİSA ile konuş</span><Maximize2 aria-hidden="true" className="size-4" /><MessageCircle aria-hidden="true" className="size-4" />
    </button>
  </>
}
