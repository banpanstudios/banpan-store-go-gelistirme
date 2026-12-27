'use client'

import { useChat } from '@ai-sdk/react'
import { authClient } from '@/lib/auth-client'
import { updateUserSettings } from '@/app/actions/settings'
import { DefaultChatTransport, lastAssistantMessageIsCompleteWithToolCalls } from 'ai'
import { ArrowDown, Maximize2, MessageCircle, Mic, Send, Sparkles, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { LisaPasswordReset } from '@/components/lisa-password-reset'

const suggestions = ['Şifremi unuttum', 'Crex puanlarımı göster', 'Mağaza bildirimlerim', 'Temayı şeffaf yap', 'İndirme sorunum var', 'Geçiş anahtarı ekle']

const toolLabels: Record<string, string> = {
  'tool-hesap_ozeti': 'Hesap bilgileri kontrol edildi',
  'tool-crex_islemleri': 'Crex hareketleri kontrol edildi',
  'tool-crex_hesabini_duzenle': 'Crex hesabı güncellendi',
  'tool-magaza_bildirimleri': 'Mağaza bildirimleri kontrol edildi',
  'tool-bildirimleri_okundu_yap': 'Bildirimler okundu olarak işaretlendi',
  'tool-indirme_ve_paket_sorunu_coz': 'İndirme ve paket durumu incelendi',
  'tool-ayarlari_guncelle': 'Ayarlar güncellendi',
  'tool-applyTheme': 'Tema uygulandı',
  'tool-refreshPage': 'Sayfa yenilendi',
  'tool-addPasskey': 'Geçiş anahtarı işlemi',
  'tool-startPasswordReset': 'Güvenli şifre sıfırlama açıldı',
}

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

const allowedThemes = ['black', 'transparent', 'personal', 'white', 'login', 'light']

export function StoreAssistant({ onApplyTheme, onRefresh }: { onApplyTheme?: (theme: string) => void; onRefresh?: () => void }) {
  const [isOpen, setIsOpen] = useState(false)
  const [input, setInput] = useState('')
  const [audioNotice, setAudioNotice] = useState('')
  const [isListening, setIsListening] = useState(false)
  const recognitionRef = useRef<VoiceRecognition | null>(null)
  const voiceDraftRef = useRef('')
  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/store-assistant' }), [])
  const conversationRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const [toolStatus, setToolStatus] = useState<Record<string, string>>({})
  const { messages, sendMessage, status, error, addToolOutput } = useChat({
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    async onToolCall({ toolCall }) {
      if (toolCall.dynamic) return
      const mark = (message: string) => setToolStatus((current) => ({ ...current, [toolCall.toolCallId]: message }))
      if (toolCall.toolName === 'applyTheme') {
        const raw = (toolCall.input ?? {}) as { theme?: string; accent?: string }
        const requested = allowedThemes.includes(raw.theme ?? '') ? raw.theme! : 'transparent'
        const accent = /^#[0-9a-fA-F]{6}$/.test(raw.accent ?? '') ? raw.accent! : '#58c8f4'
        const nextTheme = requested === 'personal' ? `personal:${accent}` : requested
        try {
          if (onApplyTheme) onApplyTheme(nextTheme)
          else await updateUserSettings({ theme: nextTheme })
          mark('Tema uygulandı ve kaydedildi.')
          addToolOutput({ tool: 'applyTheme', toolCallId: toolCall.toolCallId, output: { ok: true, theme: nextTheme } })
        } catch {
          mark('Tema kaydedilemedi.')
          addToolOutput({ tool: 'applyTheme', toolCallId: toolCall.toolCallId, output: { ok: false, error: 'Tema kaydedilemedi.' } })
        }
        return
      }
      if (toolCall.toolName === 'refreshPage') {
        mark('Sayfa yenileniyor…')
        addToolOutput({ tool: 'refreshPage', toolCallId: toolCall.toolCallId, output: { ok: true } })
        window.setTimeout(() => {
          if (onRefresh) onRefresh()
          else window.location.reload()
        }, 1200)
        return
      }
      if (toolCall.toolName === 'addPasskey') {
        const raw = (toolCall.input ?? {}) as { name?: string }
        mark('Tarayıcı geçiş anahtarı onayı bekleniyor…')
        try {
          const result = await authClient.passkey.addPasskey({ name: (raw.name ?? 'BANPAN geçiş anahtarı').slice(0, 60) })
          if (result.error) {
            mark('Geçiş anahtarı eklenemedi. Tarayıcı izinlerini ve cihaz desteğini kontrol et.')
            addToolOutput({ tool: 'addPasskey', toolCallId: toolCall.toolCallId, output: { ok: false, message: 'Geçiş anahtarı eklenemedi. Tarayıcı izinlerini ve cihaz desteğini kontrol et.' } })
          } else {
            await updateUserSettings({ passkeysEnabled: true }).catch(() => undefined)
            mark('Geçiş anahtarı bu cihaz için güvenle eklendi.')
            addToolOutput({ tool: 'addPasskey', toolCallId: toolCall.toolCallId, output: { ok: true, message: 'Geçiş anahtarı bu cihaz için güvenle eklendi.' } })
          }
        } catch {
          mark('Geçiş anahtarı eklenemedi. Tarayıcı veya cihaz desteklemiyor olabilir.')
          addToolOutput({ tool: 'addPasskey', toolCallId: toolCall.toolCallId, output: { ok: false, message: 'Geçiş anahtarı eklenemedi. Tarayıcı veya cihaz desteklemiyor olabilir.' } })
        }
        return
      }
      if (toolCall.toolName === 'startPasswordReset') {
        mark('Güvenli şifre sıfırlama formu açıldı.')
        addToolOutput({ tool: 'startPasswordReset', toolCallId: toolCall.toolCallId, output: { ok: true, form: 'password-reset' } })
      }
    },
  })
  const isSending = status === 'submitted' || status === 'streaming'

  useEffect(() => {
    if (isOpen) {
      conversationRef.current?.scrollTo({ top: conversationRef.current.scrollHeight, behavior: 'smooth' })
      if (window.matchMedia('(min-width: 821px)').matches) inputRef.current?.focus()
    }
  }, [isOpen, messages, status])

  useEffect(() => {
    if (!isOpen) return
    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') setIsOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  function sendPrompt(value: string) {
    const text = value.trim()
    if (!text || isSending) return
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
          <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-[#a1a1aa]">BANPAN Store Go · Akıllı yardımcı</p><h2 id="lisa-title" className="text-base font-bold text-white">LİSA ile hesabını yönet</h2></div>
        </div>
        <button type="button" aria-label="Mağaza yardımcısını kapat" onClick={() => setIsOpen(false)} className="lisa-toolbar-button lisa-close-button"><X aria-hidden="true" /><span>Kapat</span></button>
      </header>

      <div className="lisa-workspace">
        <section className="lisa-avatar-stage" aria-label="Seçilen animasyonlu BANPAN karakteri">
          <div className="lisa-avatar-heading"><Sparkles aria-hidden="true" /><span>Mağaza yardımcısı · düşünüyor</span></div>
          <div className="lisa-character-lineup"><img className="lisa-user-portrait" src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-mEGPgC6lR3LOQPFR9gqkDGfIIoE4er.png" alt="BANPAN Store Go için seçilen anime karakteri" /></div>
          <p className="lisa-avatar-caption" aria-live="polite">Yanıtlar ekranda yazıyla görünür.</p>
        </section>

        <section className="lisa-chat-panel" aria-label="Lisa ile sohbet">
          <div className="lisa-chat-intro"><p className="text-xs font-bold uppercase tracking-[.16em] text-[#8ce1ff]">Mağaza yardımcısı</p><h3 className="mt-2 text-2xl font-bold text-white">Nasıl yardımcı olayım?</h3><p className="mt-2 text-sm leading-6 text-[#a1a1aa]">Crex hesabın, bildirimlerin, ayarların, indirmeler ve şifre sıfırlama dahil hesabını LİSA ile yönetebilirsin.</p></div>
          <div ref={conversationRef} role="log" aria-label="Lisa ve kullanıcı arasındaki konuşma" aria-live="polite" className="lisa-conversation">
            {messages.length === 0 && <div className="lisa-suggestions">{suggestions.map((suggestion) => <button key={suggestion} type="button" onClick={() => sendPrompt(suggestion)} disabled={isSending}>{suggestion}<ArrowDown aria-hidden="true" /></button>)}</div>}
            {messages.map((message) => {
              const toolParts = message.parts.filter((part) => part.type.startsWith('tool-'))
              return <article key={message.id} className={`lisa-message ${message.role === 'user' ? 'lisa-message-user' : 'lisa-message-assistant'}`}>
                <p className="lisa-message-label">{message.role === 'user' ? 'Sen' : 'LİSA'}</p>
                <div className="lisa-message-bubble">
                  {toolParts.length > 0 && message.role === 'assistant' && <div className="lisa-tool-row">{toolParts.map((part) => {
                    const label = toolLabels[part.type] ?? 'Mağaza işlemi'
                    const state = 'state' in part ? part.state : ''
                    const callId = 'toolCallId' in part ? part.toolCallId : ''
                    const custom = toolStatus[callId]
                    return <span key={part.type + callId} className={`lisa-tool-chip${state === 'output-error' ? ' is-error' : ''}`}>{custom ?? label}</span>
                  })}</div>}
                  {message.parts.map((part, index) => part.type === 'text' ? <span key={`${message.id}-${index}`} className="whitespace-pre-wrap">{part.text}</span> : null)}
                  {message.role === 'assistant' && message.parts.map((part) => (
                    part.type === 'tool-startPasswordReset' && 'state' in part && (part.state === 'input-available' || part.state === 'output-available')
                      ? <LisaPasswordReset key={`reset-${part.toolCallId}`} />
                      : null
                  ))}
                </div>
              </article>
            })}
            {isSending && <p role="status" className="lisa-typing"><span className="lisa-typing-dots" aria-hidden="true"><i /><i /><i /></span> Lisa yanıtını hazırlıyor…</p>}
            {error && <p role="alert" className="lisa-error">Şu an yanıt veremiyorum. Biraz sonra yeniden deneyebilir ya da mağaza yardım sayfasına bakabilirsin.</p>}
          </div>

          <form onSubmit={handleSubmit} className="lisa-composer">
            <label htmlFor="store-assistant-input" className="sr-only">LİSA&apos;ya mesaj yaz</label>
            <textarea ref={inputRef} id="store-assistant-input" value={input} onChange={(event) => setInput(event.target.value)} onKeyDown={handleKeyDown} maxLength={1500} disabled={isSending} rows={2} placeholder="Lisa'ya bir şey sor…" autoComplete="off" />
            <button type="button" aria-label={isListening ? 'Sesli girişi durdur' : 'Sesli mesajla konuş'} aria-pressed={isListening} onClick={toggleVoiceInput} disabled={isSending} className={isListening ? 'lisa-voice-button is-listening' : 'lisa-voice-button'}><Mic aria-hidden="true" /></button>
            <button type="submit" aria-label="Mesajı gönder" disabled={!input.trim() || isSending}><Send aria-hidden="true" /></button>
          </form>
          <p className="sr-only" aria-live="polite">{audioNotice}</p>
          <p className="lisa-privacy-note">Şifre ve 6 haneli güvenlik kodunu sohbete yazma; şifre değişimi için güvenli formu kullan.</p>
        </section>
      </div>
      <span className="sr-only">Escape tuşuyla kapat.</span>
    </div>}

    <button type="button" aria-expanded={isOpen} aria-label={isOpen ? 'Mağaza yardımcısını kapat' : 'Mağaza yardımcısıyla tam ekranda konuş'} onClick={() => setIsOpen((current) => !current)} className="assistant-launcher fixed bottom-5 right-5 z-40 flex min-h-14 items-center gap-2.5 rounded-full border border-[#7cdefb]/30 bg-[#45c8f5] py-1.5 pl-1.5 pr-5 text-sm font-bold text-[#07121a] shadow-[0_10px_34px_rgba(69,200,245,.24)] transition hover:bg-[#78d8fb]">
      <span className="assistant-avatar assistant-avatar-launcher"><img src="https://hebbkx1anhila5yf.public.blob.vercel-storage.com/image-mEGPgC6lR3LOQPFR9gqkDGfIIoE4er.png" alt="" /></span>
      <span>LİSA ile konuş</span><Maximize2 aria-hidden="true" className="size-4" /><MessageCircle aria-hidden="true" className="size-4" />
    </button>
  </>
}
