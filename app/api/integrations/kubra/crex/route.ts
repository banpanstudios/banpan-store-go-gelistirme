import { and, eq, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { crexLedger, user } from '@/lib/db/schema'
import { requireCrexAccountFor } from '@/lib/crex-server'
import { verifyKubraRequest } from '@/lib/kubra-bridge'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const requestSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('identity'), userId: z.string().min(1).max(128) }).strict(),
  z.object({ action: z.literal('balance'), userId: z.string().min(1).max(128) }).strict(),
  z.object({ action: z.literal('debit'), userId: z.string().min(1).max(128), operationId: z.string().uuid(), amount: z.number().int().min(1).max(1_000_000) }).strict(),
])

function fail(error: string, status: number) {
  return NextResponse.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } })
}

async function readBalance(userId: string) {
  const [row] = await db.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` })
    .from(crexLedger)
    .where(eq(crexLedger.userId, userId))
  return Number(row?.balance ?? 0)
}

export async function POST(request: Request) {
  const rawBody = await request.text()
  if (Buffer.byteLength(rawBody, 'utf8') > 4096) return fail('İstek boyutu sınırı aşıldı.', 413)
  if (!verifyKubraRequest(request, rawBody)) return fail('İstek doğrulanamadı.', 401)

  let parsedBody: unknown
  try { parsedBody = JSON.parse(rawBody) } catch { return fail('Geçersiz istek.', 400) }
  const parsed = requestSchema.safeParse(parsedBody)
  if (!parsed.success) return fail('İstek alanları geçersiz.', 400)

  const { userId } = parsed.data
  const [account] = await db.select({ email: user.email, emailVerified: user.emailVerified }).from(user).where(eq(user.id, userId)).limit(1)
  if (!account || !account.emailVerified || await isAccountRestricted(userId)) return fail('Store Go hesabı doğrulanamadı.', 403)
  if (parsed.data.action === 'identity') {
    return NextResponse.json({ email: account.email.trim().toLowerCase() }, { headers: { 'Cache-Control': 'no-store' } })
  }
  try {
    await requireCrexAccountFor(userId)
  } catch {
    return fail('Store Go Crex hesabı etkin değil.', 409)
  }

  if (parsed.data.action === 'balance') {
    return NextResponse.json({ balance: await readBalance(userId) }, { headers: { 'Cache-Control': 'no-store' } })
  }

  const { amount, operationId } = parsed.data
  const reason = 'kubra_plan_purchase'
  try {
    const result = await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
      const [existing] = await tx.select({ amount: crexLedger.amount })
        .from(crexLedger)
        .where(and(eq(crexLedger.userId, userId), eq(crexLedger.reason, reason), eq(crexLedger.referenceId, operationId)))
        .limit(1)

      if (existing) {
        if (existing.amount !== -amount) return { conflict: true as const }
        const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` })
          .from(crexLedger)
          .where(eq(crexLedger.userId, userId))
        return { conflict: false as const, balance: Number(wallet?.balance ?? 0), debited: amount }
      }

      const [wallet] = await tx.select({ balance: sql<number>`coalesce(sum(${crexLedger.amount}), 0)::int` })
        .from(crexLedger)
        .where(eq(crexLedger.userId, userId))
      const balance = Number(wallet?.balance ?? 0)
      if (balance < amount) return { insufficient: true as const, balance }

      await tx.insert(crexLedger).values({
        id: crypto.randomUUID(),
        userId,
        amount: -amount,
        reason,
        referenceId: operationId,
      })
      return { conflict: false as const, balance: balance - amount, debited: amount }
    })

    if ('conflict' in result && result.conflict) return fail('İşlem kimliği farklı bir tutarla daha önce kullanılmış.', 409)
    if ('insufficient' in result && result.insufficient) return NextResponse.json({ error: 'Yetersiz Crex bakiyesi.', balance: result.balance }, { status: 409, headers: { 'Cache-Control': 'no-store' } })
    return NextResponse.json({ balance: result.balance, debited: result.debited, operationId }, { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return fail('Crex işlemi tamamlanamadı.', 500)
  }
}
