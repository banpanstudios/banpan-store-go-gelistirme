import { NextResponse } from 'next/server'
import { and, eq, sql } from 'drizzle-orm'
import { createOTP } from '@better-auth/utils/otp'
import { symmetricDecrypt } from 'better-auth/crypto'
import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storeNotifications, twoFactor, user } from '@/lib/db/schema'

const failure = (message = 'Güvenlik kodu doğrulanamadı. Authenticator uygulamasındaki güncel 6 haneli kodu gir.', status = 400) => NextResponse.json({ error: message }, { status })

export async function POST(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return failure('İstek doğrulanamadı.', 403)

  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) return failure('Oturum bulunamadı. Yeniden giriş yap.', 401)
  if (await isAccountRestricted(session.user.id)) return failure('Hesap erişimi kısıtlı.', 403)

  let payload: unknown
  try {
    const rawBody = await request.text()
    if (rawBody.length > 2048) return failure()
    payload = JSON.parse(rawBody)
  } catch {
    return failure()
  }
  if (!payload || typeof payload !== 'object') return failure()
  const { code, newPassword } = payload as { code?: unknown; newPassword?: unknown }
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return failure()
  if (typeof newPassword !== 'string' || newPassword.length < 8 || newPassword.length > 128) return failure('Yeni şifre 8 ile 128 karakter arasında olmalı.', 400)

  try {
    const [account] = await db.select({ id: user.id, twoFactorEnabled: user.twoFactorEnabled, email: user.email }).from(user).where(eq(user.id, session.user.id)).limit(1)
    if (!account?.twoFactorEnabled) return failure('Şifre sıfırlama için hesabında Authenticator ile iki adımlı doğrulama etkin olmalı.', 400)
    if (newPassword.toLowerCase() === account.email.toLowerCase()) return failure('Yeni şifre e-posta adresinle aynı olamaz.', 400)

    const [factor] = await db.select().from(twoFactor).where(eq(twoFactor.userId, account.id)).limit(1)
    if (!factor || !factor.verified) return failure('Authenticator faktörü bulunamadı.', 400)

    const now = new Date()
    if (factor.lockedUntil && factor.lockedUntil > now) return failure('Çok fazla hatalı kod denendi. 15 dakika sonra tekrar dene.', 429)
    if (factor.lockedUntil && factor.lockedUntil <= now) {
      await db.update(twoFactor).set({ failedVerificationCount: 0, lockedUntil: null }).where(eq(twoFactor.id, factor.id))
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
      return failure()
    }

    const passwordHash = await context.password.hash(newPassword)
    await context.internalAdapter.updatePassword(account.id, passwordHash)
    await db.update(twoFactor).set({ failedVerificationCount: 0, lockedUntil: null }).where(eq(twoFactor.id, factor.id))
    await db.insert(storeNotifications).values({
      id: crypto.randomUUID(),
      userId: account.id,
      senderId: 'storego-admin',
      kind: 'notice',
      title: 'Şifren LİSA ile güncellendi',
      body: 'Hesabının şifresi güvenli şifre sıfırlama formu kullanılarak değiştirildi. Bu işlemi sen yapmadıysan hesabını hemen güvene al.',
    })
    return NextResponse.json({ ok: true })
  } catch {
    return failure('Şifre güncellenemedi. Lütfen tekrar dene.', 500)
  }
}
