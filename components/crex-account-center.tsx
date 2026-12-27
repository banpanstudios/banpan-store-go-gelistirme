'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, useTransition, type FormEvent } from 'react'
import {
  ArrowDownLeft, ArrowUpRight, Check, Coins, Copy, CreditCard, Eye, EyeOff, History, Megaphone, Plus, Send, ShieldCheck, ShoppingBag, Snowflake, Sun, Wallet, X,
} from 'lucide-react'
import { closeCrexCard, createCrexCard, loadCrexCard, toggleCrexCardFreeze, transferCrex } from '@/app/actions/crex'
import { CREX_MAX_ACTIVE_CARDS, crexTransactionLabels } from '@/lib/crex-account'

type HubTransaction = { id: string; amount: number; reason: string; createdAt: string }
type HubCard = { id: string; label: string; number: string; last4: string; expiryMonth: number; expiryYear: number; balance: number; status: 'active' | 'frozen' | 'closed' }
type HubTransfer = { id: string; direction: 'in' | 'out'; counterpartName: string; amount: number; note: string; createdAt: string }

type CrexAccountCenterProps = {
  user: { id: string; name: string; email: string }
  cardEnabled: boolean
  account: { number: string; phone: string; addressLine: string; city: string; country: string; updatedAt: string }
  wallet: { balance: number; totalEarned: number; totalSpent: number; cardBalance: number }
  transactions: HubTransaction[]
  cards: HubCard[]
  transfers: HubTransfer[]
}

type TabId = 'overview' | 'history' | 'cards' | 'share'

const tabs: { id: TabId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Genel', icon: <Wallet aria-hidden="true" /> },
  { id: 'history', label: 'Kullanım geçmişi', icon: <History aria-hidden="true" /> },
  { id: 'cards', label: 'Crex kartları', icon: <CreditCard aria-hidden="true" /> },
  { id: 'share', label: 'Paylaş', icon: <Send aria-hidden="true" /> },
]

function formatCrex(value: number) {
  return value.toLocaleString('tr-TR')
}

function formatDateTime(iso: string) {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
}

function formatDate(iso: string) {
  return new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long' }).format(new Date(iso))
}

function formatCardNumber(number: string) {
  return number.replace(/(.{4})/g, '$1 ').trim()
}

function reasonLabel(reason: string) {
  return crexTransactionLabels[reason] ?? 'Crex hareketi'
}

function CrexCardTile({ card, holder, onBalanceChange }: { card: HubCard; holder: string; onBalanceChange: (balance: number) => void }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [showNumber, setShowNumber] = useState(false)
  const [loadAmount, setLoadAmount] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const frozen = card.status === 'frozen'

  function handleLoad(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setNotice('')
    const amount = Number(loadAmount)
    if (!Number.isSafeInteger(amount) || amount < 1) {
      setError('Yüklenecek Crex miktarı en az 1 olmalı.')
      return
    }
    startTransition(async () => {
      try {
        const result = await loadCrexCard(card.id, amount)
        onBalanceChange(result.balance)
        setSanitizedNotice(`Karta ${formatCrex(amount)} Crex yüklendi.`)
        setLoadAmount('')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Karta yükleme yapılamadı.')
      }
    })
  }

  function setSanitizedNotice(message: string) {
    setNotice(message)
  }

  function handleFreeze() {
    setError('')
    setNotice('')
    startTransition(async () => {
      try {
        const result = await toggleCrexCardFreeze(card.id)
        setNotice(result.status === 'frozen' ? 'Kart donduruldu. Yükleme ve harcama durduruldu.' : 'Kart yeniden etkin.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Kart durumu değiştirilemedi.')
      }
    })
  }

  function handleClose() {
    if (!window.confirm(`${card.label} kartını kapatmak istediğine emin misin? Karttaki ${formatCrex(card.balance)} Crex cüzdanına iade edilir.`)) return
    setError('')
    setNotice('')
    startTransition(async () => {
      try {
        const result = await closeCrexCard(card.id)
        onBalanceChange(result.balance)
        setNotice(result.refunded > 0 ? `Kart kapatıldı; ${formatCrex(result.refunded)} Crex cüzdanına iade edildi.` : 'Kart kapatıldı.')
        router.refresh()
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Kart kapatılamadı.')
      }
    })
  }

  return (
    <div className="crexcard-shell">
      <article className={`crexcard${frozen ? ' is-frozen' : ''}`} aria-label={`${card.label} sanal Crex kartı`}>
        <div className="crexcard-top">
          <span className="crexcard-brand"><Coins aria-hidden="true" /> BANPAN Pay</span>
          <span className="crexcard-chip">{frozen ? 'Donduruldu' : 'Sanal Crex kartı'}</span>
        </div>
        <p className="crexcard-label">{card.label}</p>
        <p className="crexcard-number">{showNumber ? formatCardNumber(card.number) : `•••• •••• •••• ${card.last4}`}</p>
        <div className="crexcard-meta">
          <span>{holder}</span>
          <span>{String(card.expiryMonth).padStart(2, '0')}/{String(card.expiryYear).slice(-2)}</span>
        </div>
        <div className="crexcard-balance"><strong>{formatCrex(card.balance)}</strong> <small>CREX</small></div>
      </article>

      <div className="crexcard-controls">
        <button type="button" className="crexhub-btn crexhub-btn-ghost" aria-pressed={showNumber} onClick={() => setShowNumber((value) => !value)}>
          {showNumber ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />} {showNumber ? 'Gizle' : 'Numarayı göster'}
        </button>
        <button type="button" className="crexhub-btn crexhub-btn-ghost" disabled={pending} onClick={handleFreeze}>
          {frozen ? <Sun aria-hidden="true" /> : <Snowflake aria-hidden="true" />} {frozen ? 'Donmayı kaldır' : 'Dondur'}
        </button>
        <button type="button" className="crexhub-btn crexhub-btn-danger" disabled={pending} onClick={handleClose}>
          <X aria-hidden="true" /> Kapat
        </button>
      </div>

      {!frozen ? (
        <form className="crexcard-load" onSubmit={handleLoad}>
          <label className="sr-only" htmlFor={`load-${card.id}`}>{card.label} kartına yüklenecek Crex</label>
          <input id={`load-${card.id}`} type="number" inputMode="numeric" min={1} max={1_000_000} step={1} value={loadAmount} onChange={(event) => setLoadAmount(event.target.value)} placeholder="Crex miktarı" disabled={pending} />
          <button type="submit" className="crexhub-btn crexhub-btn-primary" disabled={pending}>{pending ? 'İşleniyor…' : 'Karta yükle'}</button>
        </form>
      ) : <p className="crexcard-msg">Kart donduruldu. Yükleme yapmak için önce donmayı kaldır.</p>}
      {error ? <p role="alert" className="crexcard-msg is-error">{error}</p> : null}
      {notice ? <p role="status" className="crexcard-msg is-ok">{notice}</p> : null}
    </div>
  )
}

export function CrexAccountCenter({ user, cardEnabled, account, wallet, transactions, cards, transfers }: CrexAccountCenterProps) {
  const router = useRouter()
  const [tab, setTab] = useState<TabId>('overview')
  const [balance, setBalance] = useState(wallet.balance)
  const [copied, setCopied] = useState(false)
  const [historyFilter, setHistoryFilter] = useState<'all' | 'in' | 'out'>('all')

  const [cardPending, startCardTransition] = useTransition()
  const [cardError, setCardError] = useState('')
  const [cardNotice, setCardNotice] = useState('')

  const [sharePending, startShareTransition] = useTransition()
  const [shareError, setShareError] = useState('')
  const [shareNotice, setShareNotice] = useState('')

  useEffect(() => { setBalance(wallet.balance) }, [wallet.balance])

  useEffect(() => {
    if (!copied) return
    const timeout = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(timeout)
  }, [copied])

  const filteredTransactions = useMemo(() => transactions.filter((transaction) => {
    if (historyFilter === 'in') return transaction.amount > 0
    if (historyFilter === 'out') return transaction.amount < 0
    return true
  }), [historyFilter, transactions])

  async function copyAccountNumber() {
    try {
      await navigator.clipboard.writeText(account.number)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  function handleCreateCard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCardError('')
    setCardNotice('')
    const form = event.currentTarget
    const data = new FormData(form)
    startCardTransition(async () => {
      try {
        await createCrexCard(data)
        setCardNotice('Yeni sanal Crex kartı oluşturuldu.')
        form.reset()
        router.refresh()
      } catch (cause) {
        setCardError(cause instanceof Error ? cause.message : 'Sanal kart oluşturulamadı.')
      }
    })
  }

  function handleTransfer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setShareError('')
    setShareNotice('')
    const form = event.currentTarget
    const data = new FormData(form)
    const amount = Number(data.get('amount'))
    startShareTransition(async () => {
      try {
        const result = await transferCrex(data)
        setBalance(result.balance)
        setShareNotice(`${formatCrex(amount)} Crex, ${result.recipientName} hesabına gönderildi.`)
        form.reset()
        router.refresh()
      } catch (cause) {
        setShareError(cause instanceof Error ? cause.message : 'Crex gönderilemedi.')
      }
    })
  }

  return (
    <main className="crexhub">
      <div className="crexhub-inner">
        <nav className="crexhub-back" aria-label="Hızlı bağlantılar">
          <Link href="/crex">← Crex mağazası</Link>
          <Link href="/advertise">Sponsorlu reklam ver</Link>
          <Link href="/">Mağaza ana sayfası</Link>
        </nav>

        <header className="crexhub-head">
          <div>
            <p className="crexhub-eyebrow">BANPAN · CREX MERKEZ HESABI</p>
            <h1>Crex hesabın</h1>
            <p className="crexhub-lede">Kazançların, harcamaların, sanal kartların ve diğer hesaplara gönderimlerin tek yerde.</p>
          </div>
          <div className="crexhub-balance" aria-label={`Kullanılabilir bakiye ${formatCrex(balance)} Crex`}>
            <span>Kullanılabilir bakiye</span>
            <strong>{formatCrex(balance)} <small>CREX</small></strong>
          </div>
        </header>

        <div className="crexhub-tabs" role="tablist" aria-label="Crex hesabı bölümleri">
          {tabs.map((item) => (
            <button key={item.id} type="button" role="tab" id={`crexhub-tab-${item.id}`} aria-selected={tab === item.id} aria-controls={`crexhub-panel-${item.id}`} tabIndex={tab === item.id ? 0 : -1} className={`crexhub-tab${tab === item.id ? ' is-active' : ''}`} onClick={() => setTab(item.id)}>
              {item.icon} {item.label}
            </button>
          ))}
        </div>

        <div role="tabpanel" id="crexhub-panel-overview" aria-labelledby="crexhub-tab-overview" hidden={tab !== 'overview'} className="crexhub-panel">
          <div className="crexhub-stats">
            <div className="crexhub-stat"><span>Kullanılabilir bakiye</span><strong>{formatCrex(balance)}</strong><small>Crex cüzdanı</small></div>
            <div className="crexhub-stat is-earn"><span>Toplam kazanç</span><strong>+{formatCrex(wallet.totalEarned)}</strong><small>Ödül, satış ve gelen transferler</small></div>
            <div className="crexhub-stat"><span>Toplam harcama</span><strong>{formatCrex(wallet.totalSpent)}</strong><small>Alım, reklam ve gönderimler</small></div>
            <div className="crexhub-stat"><span>Crex kartlarında</span><strong>{formatCrex(wallet.cardBalance)}</strong><small>{cards.length} etkin sanal kart</small></div>
          </div>

          <div className="crexhub-grid">
            <section className="crexhub-card" aria-labelledby="crexhub-account-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Hesap bilgileri</p>
                  <h2 id="crexhub-account-title">Merkez hesabın</h2>
                </div>
                <span className="crexhub-badge"><ShieldCheck aria-hidden="true" /> Etkin</span>
              </div>
              <dl className="crexhub-facts">
                <div><dt>Hesap sahibi</dt><dd>{user.name}</dd></div>
                <div>
                  <dt>Crex hesap numarası</dt>
                  <dd className="crexhub-accountno">
                    <code>{account.number}</code>
                    <button type="button" className="crexhub-btn crexhub-btn-ghost" onClick={() => void copyAccountNumber()} aria-label="Crex hesap numarasını kopyala">
                      {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} {copied ? 'Kopyalandı' : 'Kopyala'}
                    </button>
                  </dd>
                </div>
                <div><dt>E-posta</dt><dd>{user.email}</dd></div>
                <div><dt>Telefon</dt><dd>{account.phone}</dd></div>
                <div><dt>Ülke / şehir</dt><dd>{account.city}, {account.country}</dd></div>
                <div><dt>Adres bölgesi</dt><dd>{account.addressLine}</dd></div>
                <div><dt>Son güncelleme</dt><dd>{formatDate(account.updatedAt)}</dd></div>
              </dl>
              <p className="crexhub-hint">Crex hesap numaranı diğer kullanıcılarla paylaşarak sana Crex göndermelerini sağlayabilirsin.</p>
            </section>

            <section className="crexhub-card" aria-labelledby="crexhub-recent-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Kullanım geçmişi</p>
                  <h2 id="crexhub-recent-title">Son hareketler</h2>
                </div>
                <button type="button" className="crexhub-btn crexhub-btn-ghost" onClick={() => setTab('history')}>Tümünü gör</button>
              </div>
              {transactions.length === 0 ? (
                <p className="crexhub-empty">Henüz Crex hareketin yok. Uygulama indirerek veya günlük ödülle kazanmaya başlayabilirsin.</p>
              ) : (
                <ul className="crexhub-activity">
                  {transactions.slice(0, 6).map((transaction) => (
                    <li key={transaction.id}>
                      <span className={`crexhub-activity-icon${transaction.amount > 0 ? ' is-in' : ''}`} aria-hidden="true">{transaction.amount > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
                      <span className="crexhub-activity-main">
                        <b>{reasonLabel(transaction.reason)}</b>
                        <small>{formatDateTime(transaction.createdAt)}</small>
                      </span>
                      <span className={`crexhub-activity-amount${transaction.amount > 0 ? ' is-in' : ''}`}>{transaction.amount > 0 ? '+' : ''}{formatCrex(transaction.amount)} Crex</span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="crexhub-shortcuts">
                <button type="button" className="crexhub-btn crexhub-btn-primary" onClick={() => setTab('cards')}><CreditCard aria-hidden="true" /> Crex kartların</button>
                <button type="button" className="crexhub-btn crexhub-btn-ghost" onClick={() => setTab('share')}><Send aria-hidden="true" /> Crex paylaş</button>
                <Link href="/crex" className="crexhub-btn crexhub-btn-ghost"><ShoppingBag aria-hidden="true" /> Crex mağazası</Link>
                <Link href="/advertise" className="crexhub-btn crexhub-btn-ghost"><Megaphone aria-hidden="true" /> Reklam ver</Link>
              </div>
            </section>
          </div>
        </div>

        <div role="tabpanel" id="crexhub-panel-history" aria-labelledby="crexhub-tab-history" hidden={tab !== 'history'} className="crexhub-panel">
          <section className="crexhub-card" aria-labelledby="crexhub-history-title">
            <div className="crexhub-card-head">
              <div>
                <p className="crexhub-kicker">Kullanım geçmişi</p>
                <h2 id="crexhub-history-title">Tüm Crex hareketleri</h2>
                <p className="crexhub-hint">Kazançların (artı) ve harcamaların (eksi) son 150 hareketi.</p>
              </div>
              <div className="crexhub-filters" role="group" aria-label="Hareket filtresi">
                {([['all', 'Tümü'], ['in', 'Kazançlar'], ['out', 'Alımlar']] as const).map(([value, label]) => (
                  <button key={value} type="button" className={`crexhub-filter${historyFilter === value ? ' is-active' : ''}`} aria-pressed={historyFilter === value} onClick={() => setHistoryFilter(value)}>{label}</button>
                ))}
              </div>
            </div>
            {filteredTransactions.length === 0 ? (
              <p className="crexhub-empty">Bu filtreye uyan Crex hareketi yok.</p>
            ) : (
              <ul className="crexhub-activity is-full">
                {filteredTransactions.map((transaction) => (
                  <li key={transaction.id}>
                    <span className={`crexhub-activity-icon${transaction.amount > 0 ? ' is-in' : ''}`} aria-hidden="true">{transaction.amount > 0 ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
                    <span className="crexhub-activity-main">
                      <b>{reasonLabel(transaction.reason)}</b>
                      <small>{formatDateTime(transaction.createdAt)}</small>
                    </span>
                    <span className={`crexhub-activity-amount${transaction.amount > 0 ? ' is-in' : ''}`}>{transaction.amount > 0 ? '+' : ''}{formatCrex(transaction.amount)} Crex</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div role="tabpanel" id="crexhub-panel-cards" aria-labelledby="crexhub-tab-cards" hidden={tab !== 'cards'} className="crexhub-panel">
          <section className="crexhub-card" aria-labelledby="crexhub-cards-title">
            <div className="crexhub-card-head">
              <div>
                <p className="crexhub-kicker">Sanal Crex kartları</p>
                <h2 id="crexhub-cards-title">Crex kartların</h2>
                <p className="crexhub-hint">Crex bakiyeni sanal kartlara ayır, dondur veya cüzdanına geri al. Kartlar gerçek ödeme kartı değildir; yalnızca mağaza içinde kullanılır.</p>
              </div>
              <span className="crexhub-pill">{cards.length}/{CREX_MAX_ACTIVE_CARDS} kart</span>
            </div>

            {!cardEnabled ? (
              <p className="crexhub-empty">Sanal Crex kartları şu anda yönetici tarafından kapalı. Crex puanlarını yine cüzdanından kullanabilirsin.</p>
            ) : (
              <>
                <form className="crexhub-inline-form" onSubmit={handleCreateCard}>
                  <label htmlFor="crex-card-label">Yeni kart adı</label>
                  <input id="crex-card-label" name="label" required minLength={2} maxLength={30} placeholder="Örn. Oyun harcamaları" />
                  <button type="submit" className="crexhub-btn crexhub-btn-primary" disabled={cardPending}>
                    <Plus aria-hidden="true" /> {cardPending ? 'Oluşturuluyor…' : 'Sanal kart oluştur'}
                  </button>
                </form>
                {cardError ? <p role="alert" className="crexhub-msg is-error">{cardError}</p> : null}
                {cardNotice ? <p role="status" className="crexhub-msg is-ok">{cardNotice}</p> : null}

                {cards.length === 0 ? (
                  <p className="crexhub-empty">Henüz sanal kartın yok. Yukarıdan ilk Crex kartını oluşturabilirsin.</p>
                ) : (
                  <div className="crexcard-grid">
                    {cards.map((card) => <CrexCardTile key={card.id} card={card} holder={user.name} onBalanceChange={setBalance} />)}
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        <div role="tabpanel" id="crexhub-panel-share" aria-labelledby="crexhub-tab-share" hidden={tab !== 'share'} className="crexhub-panel">
          <div className="crexhub-grid">
            <section className="crexhub-card" aria-labelledby="crexhub-share-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Diğer hesaplara paylaş</p>
                  <h2 id="crexhub-share-title">Crex gönder</h2>
                  <p className="crexhub-hint">Crex puanlarını başka bir Crex hesabına anında gönder. Alıcının e-postası veya Crex hesap numarası yeterli.</p>
                </div>
                <span className="crexhub-pill">Gönderilebilir: {formatCrex(balance)} Crex</span>
              </div>
              <form className="crexhub-transfer-form" onSubmit={handleTransfer}>
                <label>Alıcı e-posta veya Crex hesap numarası
                  <input name="recipient" required maxLength={254} autoComplete="off" placeholder="ornek@eposta.com veya CRX-AB12-CD34" />
                </label>
                <label>Gönderilecek Crex
                  <input name="amount" type="number" required min={1} max={1_000_000} step={1} inputMode="numeric" placeholder="0" />
                </label>
                <label>Not (isteğe bağlı)
                  <input name="note" maxLength={120} placeholder="Kısa bir not" />
                </label>
                <button type="submit" className="crexhub-btn crexhub-btn-primary" disabled={sharePending}>
                  <Send aria-hidden="true" /> {sharePending ? 'Gönderiliyor…' : 'Crex gönder'}
                </button>
              </form>
              {shareError ? <p role="alert" className="crexhub-msg is-error">{shareError}</p> : null}
              {shareNotice ? <p role="status" className="crexhub-msg is-ok">{shareNotice}</p> : null}
              <p className="crexhub-hint">Alıcının Crex hesabı etkin olmalı. Gönderimler anında hesaplara işlenir ve geri alınamaz.</p>
            </section>

            <section className="crexhub-card" aria-labelledby="crexhub-transfers-title">
              <div className="crexhub-card-head">
                <div>
                  <p className="crexhub-kicker">Paylaşım geçmişi</p>
                  <h2 id="crexhub-transfers-title">Son transferler</h2>
                </div>
              </div>
              {transfers.length === 0 ? (
                <p className="crexhub-empty">Henüz Crex transferi yok. İlk paylaşımını yukarıdaki formdan yapabilirsin.</p>
              ) : (
                <ul className="crexhub-activity is-full">
                  {transfers.map((transfer) => (
                    <li key={transfer.id}>
                      <span className={`crexhub-activity-icon${transfer.direction === 'in' ? ' is-in' : ''}`} aria-hidden="true">{transfer.direction === 'in' ? <ArrowDownLeft /> : <ArrowUpRight />}</span>
                      <span className="crexhub-activity-main">
                        <b>{transfer.direction === 'in' ? `${transfer.counterpartName} hesabından geldi` : `${transfer.counterpartName} hesabına gönderildi`}</b>
                        <small>{formatDateTime(transfer.createdAt)}{transfer.note ? ` · ${transfer.note}` : ''}</small>
                      </span>
                      <span className={`crexhub-activity-amount${transfer.direction === 'in' ? ' is-in' : ''}`}>{transfer.direction === 'in' ? '+' : '-'}{formatCrex(transfer.amount)} Crex</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </div>
    </main>
  )
}
