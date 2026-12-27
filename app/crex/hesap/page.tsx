import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { adminSettings, crexCards, crexLedger, crexTransfers, user, userContactDetails } from '@/lib/db/schema'
import { and, desc, eq, ne, or, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { CrexAccountEnrollment } from '@/components/crex-account-enrollment'
import { CrexAccountCenter } from '@/components/crex-account-center'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'
import { ensureCrexAccountNumber } from '@/lib/crex-server'

export default async function CrexHubPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  if (await isAccountRestricted(session.user.id)) redirect('/')

  const [contactRows, settingsRows] = await Promise.all([
    db.select().from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1),
    db.select({ crexCardEnabled: adminSettings.crexCardEnabled }).from(adminSettings).where(eq(adminSettings.id, 'default')).limit(1),
  ])
  const contactDetails = contactRows[0] ?? null
  if (!isCrexAccountComplete(contactDetails)) {
    return (
      <main className="min-h-screen bg-[#0c0e12] px-5 py-8 text-white">
        <div className="mx-auto max-w-4xl">
          <header>
            <p className="text-xs font-bold uppercase tracking-[.2em] text-cyan-200">BANPAN · Puan mağazanız ve hesabınız</p>
            <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Crex hesabınızı etkinleştirin.</h1>
            <p className="mt-2 text-sm leading-6 text-zinc-400">Kullanım geçmişi, sanal Crex kartları ve diğer hesaplara Crex gönderme için hesabını tamamla.</p>
          </header>
          <CrexAccountEnrollment contactDetails={contactDetails} />
        </div>
      </main>
    )
  }

  const accountNumber = contactDetails.accountNumber ?? await ensureCrexAccountNumber(session.user.id)
  const senderUser = alias(user, 'transfer_sender')
  const recipientUser = alias(user, 'transfer_recipient')

  const [walletRows, totalsRows, transactionRows, cardRows, transferRows] = await Promise.all([
    db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({
      earned: sql<number>`coalesce(sum(case when ${crexLedger.amount} > 0 then ${crexLedger.amount} else 0 end), 0)::int`,
      spent: sql<number>`coalesce(sum(case when ${crexLedger.amount} < 0 then -${crexLedger.amount} else 0 end), 0)::int`,
    }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)),
    db.select({ id: crexLedger.id, amount: crexLedger.amount, reason: crexLedger.reason, createdAt: crexLedger.createdAt }).from(crexLedger).where(eq(crexLedger.userId, session.user.id)).orderBy(desc(crexLedger.createdAt)).limit(150),
    db.select({ id: crexCards.id, label: crexCards.label, number: crexCards.number, last4: crexCards.last4, expiryMonth: crexCards.expiryMonth, expiryYear: crexCards.expiryYear, balance: crexCards.balance, status: crexCards.status }).from(crexCards).where(and(eq(crexCards.userId, session.user.id), ne(crexCards.status, 'closed'))).orderBy(desc(crexCards.createdAt)),
    db.select({ id: crexTransfers.id, senderId: crexTransfers.senderId, recipientId: crexTransfers.recipientId, amount: crexTransfers.amount, note: crexTransfers.note, createdAt: crexTransfers.createdAt, senderName: senderUser.name, recipientName: recipientUser.name }).from(crexTransfers).leftJoin(senderUser, eq(senderUser.id, crexTransfers.senderId)).leftJoin(recipientUser, eq(recipientUser.id, crexTransfers.recipientId)).where(or(eq(crexTransfers.senderId, session.user.id), eq(crexTransfers.recipientId, session.user.id))).orderBy(desc(crexTransfers.createdAt)).limit(25),
  ])

  const totals = totalsRows[0]
  const cardBalance = cardRows.reduce((sum, card) => sum + card.balance, 0)

  return (
    <CrexAccountCenter
      user={{ id: session.user.id, name: session.user.name, email: session.user.email }}
      cardEnabled={settingsRows[0]?.crexCardEnabled ?? true}
      account={{
        number: accountNumber,
        phone: contactDetails.phone,
        addressLine: contactDetails.addressLine,
        city: contactDetails.city,
        country: contactDetails.country,
        updatedAt: contactDetails.updatedAt.toISOString(),
      }}
      wallet={{ balance: Number(walletRows[0]?.balance ?? 0), totalEarned: Number(totals?.earned ?? 0), totalSpent: Number(totals?.spent ?? 0), cardBalance }}
      transactions={transactionRows.map((row) => ({ id: row.id, amount: row.amount, reason: row.reason, createdAt: row.createdAt.toISOString() }))}
      cards={cardRows.map((card) => ({ ...card }))}
      transfers={transferRows.map((row) => ({
        id: row.id,
        direction: row.senderId === session.user.id ? 'out' as const : 'in' as const,
        counterpartName: (row.senderId === session.user.id ? row.recipientName : row.senderName) ?? 'Crex hesabı',
        amount: row.amount,
        note: row.note,
        createdAt: row.createdAt.toISOString(),
      }))}
    />
  )
}
