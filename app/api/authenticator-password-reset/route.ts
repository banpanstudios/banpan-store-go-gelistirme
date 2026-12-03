import { randomBytes } from 'node:crypto'
import { NextResponse } from 'next/server'
import { and, eq, sql } from 'drizzle-orm'
import { createOTP } from '@better-auth/utils/otp'
import { symmetricDecrypt } from 'better-auth/crypto'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { twoFactor, user } from '@/lib/db/schema'

const genericFailure = () => NextResponse.json(
  { error: 'E-posta veya doğrulama kodu geçersiz. Bilgilerini kontrol edip yeniden dene.' },
  { status: 400 },
)

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return NextResponse.json({ error: 'İstek doğrulanamadı.' }, { status: 403 })
  }

  let payload: unknown
  try {
    const rawBody = await request.text()
    if (rawBody.length > 2048) return genericFailure()
    payload = JSON.parse(rawBody)
  } catch {
    return genericFailure()
  }

  if (!payload || typeof payload !== 'object') return genericFailure()
  const { email, code } = payload as { email?: unknown; code?: unknown }
  if (typeof email !== 'string' || email.length > 254 || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
    return genericFailure()
  }

  const normalizedEmail = email.trim().toLowerCase()
  if (!normalizedEmail) return genericFailure()

  try {
    const [account] = await db
      .select({ id: user.id, twoFactorEnabled: user.twoFactorEnabled })
      .from(user)
      .where(eq(user.email, normalizedEmail))
      .limit(1)

    if (!account?.twoFactorEnabled) return genericFailure()

    const [factor] = await db
      .select()
      .from(twoFactor)
      .where(eq(twoFactor.userId, account.id))
      .limit(1)

    if (!factor || !factor.verified) return genericFailure()

    const now = new Date()
    if (factor.lockedUntil && factor.lockedUntil > now) return genericFailure()
    if (factor.lockedUntil && factor.lockedUntil <= now) {
      await db.update(twoFactor)
        .set({ failedVerificationCount: 0, lockedUntil: null })
        .where(eq(twoFactor.id, factor.id))
    }

    const context = await auth.$context
    const secret = await symmetricDecrypt({ key: context.secretConfig, data: factor.secret })
    const isValid = await createOTP(secret, { digits: 6, period: 30 }).verify(code)

    if (!isValid) {
      const [updated] = await db.update(twoFactor)
        .set({ failedVerificationCount: sql`${twoFactor.failedVerificationCount} + 1` })
        .where(eq(twoFactor.id, factor.id))
        .returning({ failedVerificationCount: twoFactor.failedVerificationCount })

      if ((updated?.failedVerificationCount ?? 0) >= 10) {
        await db.update(twoFactor)
          .set({ lockedUntil: new Date(Date.now() + 15 * 60 * 1000) })
          .where(and(eq(twoFactor.id, factor.id), sql`${twoFactor.failedVerificationCount} >= 10`))
      }

      return genericFailure()
    }

    const token = randomBytes(32).toString('base64url')
    await context.internalAdapter.createVerificationValue({
      identifier: `reset-password:${token}`,
      value: account.id,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    })
    await db.update(twoFactor)
      .set({ failedVerificationCount: 0, lockedUntil: null })
      .where(eq(twoFactor.id, factor.id))

    return NextResponse.json({ token })
  } catch {
    return genericFailure()
  }
}
