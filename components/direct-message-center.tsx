'use client'

import { useState, type FormEvent } from 'react'
import useSWR from 'swr'
import { ArrowLeft, Ban, MessageCircle, Search, Send, UserRound, UserRoundX } from 'lucide-react'
import {
  blockDirectMessageUser,
  getDirectMessages,
  listBlockedDirectMessageUsers,
  listDirectConversations,
  searchDirectMessageUsers,
  sendDirectMessage,
  unblockDirectMessageUser,
} from '@/app/actions/messages'

type MessageUser = { id: string; name: string; image: string | null }
type Conversation = { user: MessageUser; preview: string; createdAt: string; unreadCount: number }
type DirectMessage = { id: string; senderId: string; body: string; createdAt: string; readAt: string | null }

function UserAvatar({ person, size = 'normal' }: { person: MessageUser; size?: 'normal' | 'large' }) {
  return <span className={`dm-avatar${size === 'large' ? ' dm-avatar-large' : ''}`} aria-hidden="true">
    {person.image ? <img src={person.image} alt="" /> : <span>{person.name.slice(0, 1).toLocaleUpperCase('tr-TR') || <UserRound />}</span>}
  </span>
}

function formatMessageDate(value: string) {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
}

export function DirectMessageCenter({ viewerId }: { viewerId: string }) {
  const [selected, setSelected] = useState<MessageUser | null>(null)
  const [search, setSearch] = useState('')
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pending, setPending] = useState(false)
  const { data: conversations = [], mutate: refreshConversations } = useSWR<Conversation[]>('direct-message-conversations', () => listDirectConversations(), { refreshInterval: 5000, revalidateOnFocus: true })
  const { data: searchResults = [], isLoading: searching } = useSWR<MessageUser[]>(search.trim().length >= 2 ? `direct-message-search:${search.trim()}` : null, () => searchDirectMessageUsers(search.trim()), { keepPreviousData: false })
  const { data: blockedUsers = [], mutate: refreshBlocked } = useSWR<MessageUser[]>('direct-message-blocked-users', () => listBlockedDirectMessageUsers(), { revalidateOnFocus: true })
  const { data: messages = [], isLoading: loadingThread, mutate: refreshThread } = useSWR<DirectMessage[]>(selected ? `direct-message-thread:${selected.id}` : null, () => getDirectMessages(selected!.id), { refreshInterval: 4000, revalidateOnFocus: true })

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !draft.trim() || pending) return
    setError('')
    setPending(true)
    try {
      const sent = await sendDirectMessage(selected.id, draft)
      setDraft('')
      await Promise.all([
        refreshThread((current) => [...(current ?? []), sent], { revalidate: false }),
        refreshConversations(),
      ])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Mesaj gönderilemedi.')
    } finally {
      setPending(false)
    }
  }

  async function handleBlock() {
    if (!selected || !window.confirm(`${selected.name} kullanıcısını engellemek istiyor musun?`)) return
    setError('')
    try {
      await blockDirectMessageUser(selected.id)
      setNotice(`${selected.name} engellendi. Bu kullanıcıyla mesajlaşma durduruldu.`)
      setSelected(null)
      await Promise.all([refreshConversations(), refreshBlocked()])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Kullanıcı engellenemedi.')
    }
  }

  async function handleUnblock(person: MessageUser) {
    try {
      await unblockDirectMessageUser(person.id)
      setNotice(`${person.name} için engel kaldırıldı.`)
      await refreshBlocked()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Engel kaldırılamadı.')
    }
  }

  function chooseUser(person: MessageUser) {
    setSelected(person)
    setSearch('')
    setError('')
    setNotice('')
  }

  const totalUnread = conversations.reduce((sum, conversation) => sum + conversation.unreadCount, 0)

  return <section className="dm-center" aria-label="Özel mesajlar">
    <header className="dm-heading">
      <div className="dm-heading-icon"><MessageCircle aria-hidden="true" /></div>
      <div className="min-w-0 flex-1"><p className="dm-eyebrow">BANPAN · ÖZEL MESAJLAR</p><h3>Mesajların</h3><p>Diğer kullanıcıları bul ve güvenli şekilde sohbet et.</p></div>
      {totalUnread > 0 && <span className="dm-unread-total" aria-label={`${totalUnread} okunmamış mesaj`}>{totalUnread}</span>}
    </header>

    {notice && <p className="dm-notice" role="status">{notice}</p>}
    {error && <p className="dm-error" role="alert">{error}</p>}

    <div className="dm-layout">
      <aside className={`dm-sidebar${selected ? ' dm-sidebar-hidden-mobile' : ''}`} aria-label="Sohbet listesi ve kullanıcı arama">
        <label className="dm-search"><Search aria-hidden="true" /><span className="sr-only">Kullanıcı ara</span><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Kullanıcı adı ara…" maxLength={48} autoComplete="off" /></label>
        {search.trim().length >= 2 && <div className="dm-search-results" aria-live="polite">
          <p className="dm-list-label">KULLANICILAR</p>
          {searching ? <p className="dm-muted">Kullanıcılar aranıyor…</p> : searchResults.length ? searchResults.map((person) => <button key={person.id} type="button" className="dm-person-row" onClick={() => chooseUser(person)}><UserAvatar person={person} /><span className="dm-person-name">{person.name}</span><MessageCircle aria-hidden="true" /></button>) : <p className="dm-muted">Bu adla kullanıcı bulunamadı.</p>}
        </div>}
        <div className="dm-conversation-list">
          <p className="dm-list-label">SOHBETLER</p>
          {conversations.length ? conversations.map((conversation) => <button key={conversation.user.id} type="button" className={`dm-person-row dm-conversation-row${selected?.id === conversation.user.id ? ' is-selected' : ''}`} onClick={() => chooseUser(conversation.user)}><UserAvatar person={conversation.user} /><span className="dm-person-copy"><span className="dm-person-name">{conversation.user.name}</span><span className="dm-preview">{conversation.preview}</span></span>{conversation.unreadCount > 0 && <span className="dm-unread-badge">{conversation.unreadCount}</span>}</button>) : <p className="dm-muted">Henüz sohbet yok. Yeni bir kullanıcı ara.</p>}
        </div>
        {blockedUsers.length > 0 && <details className="dm-blocked"><summary><UserRoundX aria-hidden="true" /> Engellenen kullanıcılar ({blockedUsers.length})</summary><div>{blockedUsers.map((person) => <div key={person.id} className="dm-blocked-row"><span>{person.name}</span><button type="button" onClick={() => void handleUnblock(person)}>Engeli kaldır</button></div>)}</div></details>}
      </aside>

      <div className={`dm-thread${selected ? ' dm-thread-active-mobile' : ''}`}>
        {selected ? <>
          <header className="dm-thread-head"><button type="button" className="dm-back" onClick={() => setSelected(null)} aria-label="Sohbet listesine dön"><ArrowLeft aria-hidden="true" /></button><UserAvatar person={selected} /><div className="dm-thread-person"><strong>{selected.name}</strong><span>Özel sohbet · yalnızca ikiniz görebilirsiniz</span></div><button type="button" className="dm-block-button" onClick={() => void handleBlock()} aria-label={`${selected.name} kullanıcısını engelle`}><Ban aria-hidden="true" /><span>Engelle</span></button></header>
          <div className="dm-messages" role="log" aria-label={`${selected.name} ile sohbet`} aria-live="polite">
            {loadingThread && messages.length === 0 ? <p className="dm-muted">Sohbet yükleniyor…</p> : messages.length ? messages.map((message) => <article key={message.id} className={`dm-message${message.senderId === viewerId ? ' dm-message-own' : ''}`}><p>{message.body}</p><time dateTime={message.createdAt}>{formatMessageDate(message.createdAt)}</time></article>) : <div className="dm-empty-thread"><MessageCircle aria-hidden="true" /><strong>Sohbeti başlat</strong><span>{selected.name} kullanıcısına ilk mesajını gönder.</span></div>}
          </div>
          <form className="dm-composer" onSubmit={handleSend}><label className="sr-only" htmlFor="direct-message-draft">Mesajını yaz</label><textarea id="direct-message-draft" value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={2000} rows={2} placeholder="Mesajını yaz…" disabled={pending} /><button type="submit" aria-label="Mesaj gönder" disabled={!draft.trim() || pending}><Send aria-hidden="true" /></button><span className="dm-composer-note">Kişisel bilgilerini paylaşırken dikkatli ol.</span></form>
        </> : <div className="dm-empty-state"><div><MessageCircle aria-hidden="true" /><h4>Bir sohbet seç</h4><p>Önceki sohbetlerinden birini aç veya yukarıdan kullanıcı ara.</p></div></div>}
      </div>
    </div>
  </section>
}
