import { APIError, createAuthEndpoint, sessionMiddleware } from 'better-auth/api'
import { expireCookie, setSessionCookie } from 'better-auth/cookies'
import type { BetterAuthPlugin } from 'better-auth'
import * as z from 'zod'

export const PATTERN_MIN_DOTS = 4
export const PATTERN_MAX_ATTEMPTS = 5
const TWO_FACTOR_COOKIE_NAME = 'two_factor'
const TWO_FACTOR_COOKIE_MAX_AGE = 600
const PATTERN_MODEL = 'patternCredential'

const patternShape = z
  .array(z.number().int().min(0).max(8))
  .min(PATTERN_MIN_DOTS)
  .max(9)
  .refine((dots) => new Set(dots).size === dots.length, { message: 'Aynı nokta iki kez kullanılamaz.' })

const serializePattern = (dots: number[]) => dots.join('-')

export function patternAuth() {
  return {
    id: 'pattern-auth',
    endpoints: {
      patternStatus: createAuthEndpoint('/pattern/status', { method: 'GET', use: [sessionMiddleware] }, async (ctx) => {
        const userId = ctx.context.session.user.id
        const [pattern, totp] = await Promise.all([
          ctx.context.adapter.findOne({ model: PATTERN_MODEL, where: [{ field: 'userId', value: userId }] }),
          ctx.context.adapter.findOne({ model: 'twoFactor', where: [{ field: 'userId', value: userId }] }),
        ])
        return ctx.json({
          patternEnabled: Boolean(pattern),
          totpEnabled: Boolean(totp && (totp as { verified?: boolean }).verified !== false),
        })
      }),

      patternPending: createAuthEndpoint('/pattern/pending', { method: 'GET' }, async (ctx) => {
        const twoFactorCookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME, { maxAge: TWO_FACTOR_COOKIE_MAX_AGE })
        const identifier = await ctx.getSignedCookie(twoFactorCookie.name, ctx.context.secret)
        if (!identifier) return ctx.json({ pending: false, patternEnabled: false, totpEnabled: false })

        const challenge = await ctx.context.internalAdapter.findVerificationValue(identifier)
        if (!challenge || challenge.expiresAt < new Date()) {
          return ctx.json({ pending: false, patternEnabled: false, totpEnabled: false })
        }

        const [pattern, totp] = await Promise.all([
          ctx.context.adapter.findOne({ model: PATTERN_MODEL, where: [{ field: 'userId', value: challenge.value }] }),
          ctx.context.adapter.findOne({ model: 'twoFactor', where: [{ field: 'userId', value: challenge.value }] }),
        ])
        return ctx.json({
          pending: true,
          patternEnabled: Boolean(pattern),
          totpEnabled: Boolean(totp && (totp as { verified?: boolean }).verified !== false),
        })
      }),

      patternEnable: createAuthEndpoint(
        '/pattern/enable',
        {
          method: 'POST',
          use: [sessionMiddleware],
          body: z.object({ password: z.string().min(1), pattern: patternShape }),
        },
        async (ctx) => {
          const user = ctx.context.session.user
          const credentialAccount = await ctx.context.internalAdapter.findCredentialAccount(user.id)
          const currentPassword = credentialAccount?.password
          if (
            !currentPassword ||
            !(await ctx.context.password.verify({ hash: currentPassword, password: ctx.body.password }))
          ) {
            throw new APIError('BAD_REQUEST', { message: 'Parola hatalı.', code: 'INVALID_PASSWORD' })
          }

          const patternHash = await ctx.context.password.hash(serializePattern(ctx.body.pattern))
          const existing = await ctx.context.adapter.findOne({
            model: PATTERN_MODEL,
            where: [{ field: 'userId', value: user.id }],
          })
          if (existing) {
            await ctx.context.adapter.update({
              model: PATTERN_MODEL,
              where: [{ field: 'userId', value: user.id }],
              update: { patternHash },
            })
          } else {
            await ctx.context.adapter.create({
              model: PATTERN_MODEL,
              data: { userId: user.id, patternHash },
            })
          }

          if (!user.twoFactorEnabled) {
            await ctx.context.internalAdapter.updateUser(user.id, { twoFactorEnabled: true })
          }
          return ctx.json({ enabled: true })
        },
      ),

      patternDisable: createAuthEndpoint(
        '/pattern/disable',
        {
          method: 'POST',
          use: [sessionMiddleware],
          body: z.object({ password: z.string().min(1) }),
        },
        async (ctx) => {
          const user = ctx.context.session.user
          const credentialAccount = await ctx.context.internalAdapter.findCredentialAccount(user.id)
          const currentPassword = credentialAccount?.password
          if (
            !currentPassword ||
            !(await ctx.context.password.verify({ hash: currentPassword, password: ctx.body.password }))
          ) {
            throw new APIError('BAD_REQUEST', { message: 'Parola hatalı.', code: 'INVALID_PASSWORD' })
          }

          const existing = await ctx.context.adapter.findOne({
            model: PATTERN_MODEL,
            where: [{ field: 'userId', value: user.id }],
          })
          if (existing) {
            await ctx.context.adapter.delete({ model: PATTERN_MODEL, where: [{ field: 'userId', value: user.id }] })
          }

          const totp = await ctx.context.adapter.findOne({
            model: 'twoFactor',
            where: [{ field: 'userId', value: user.id }],
          })
          if (!totp && user.twoFactorEnabled) {
            await ctx.context.internalAdapter.updateUser(user.id, { twoFactorEnabled: false })
          }
          return ctx.json({ enabled: false })
        },
      ),

      patternVerify: createAuthEndpoint(
        '/pattern/verify',
        {
          method: 'POST',
          body: z.object({ pattern: patternShape }),
        },
        async (ctx) => {
          const twoFactorCookie = ctx.context.createAuthCookie(TWO_FACTOR_COOKIE_NAME, {
            maxAge: TWO_FACTOR_COOKIE_MAX_AGE,
          })
          const identifier = await ctx.getSignedCookie(twoFactorCookie.name, ctx.context.secret)
          const challenge = identifier
            ? await ctx.context.internalAdapter.findVerificationValue(identifier)
            : null
          if (!identifier || !challenge || challenge.expiresAt < new Date()) {
            expireCookie(ctx, twoFactorCookie)
            throw new APIError('UNAUTHORIZED', {
              message: 'Giriş doğrulamasının süresi doldu. Lütfen yeniden giriş yap.',
              code: 'INVALID_TWO_FACTOR_COOKIE',
            })
          }

          const attemptsKey = `2fa-attempts-${identifier}`
          const attemptsRecord = await ctx.context.internalAdapter
            .consumeVerificationValue(attemptsKey)
            .catch(() => null)
          const attempts = Number(attemptsRecord?.value ?? '0')
          if (!Number.isInteger(attempts) || attempts >= PATTERN_MAX_ATTEMPTS) {
            await ctx.context.internalAdapter.consumeVerificationValue(identifier).catch(() => {})
            expireCookie(ctx, twoFactorCookie)
            throw new APIError('BAD_REQUEST', {
              message: 'Çok fazla hatalı desen denemesi yaptın. Lütfen yeniden giriş yap.',
              code: 'TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE',
            })
          }
          const rearmAttempts = (count: number) =>
            ctx.context.internalAdapter
              .createVerificationValue({ value: String(count), identifier: attemptsKey, expiresAt: challenge.expiresAt })
              .catch(() => {})

          const credential = await ctx.context.adapter.findOne({
            model: PATTERN_MODEL,
            where: [{ field: 'userId', value: challenge.value }],
          })
          const patternHash = (credential as { patternHash?: string } | null)?.patternHash
          if (!patternHash) {
            await rearmAttempts(attempts)
            throw new APIError('BAD_REQUEST', { message: 'Bu hesapta desen ayarlı değil.', code: 'PATTERN_NOT_ENABLED' })
          }

          const valid = await ctx.context.password.verify({
            hash: patternHash,
            password: serializePattern(ctx.body.pattern),
          })
          if (!valid) {
            await rearmAttempts(attempts + 1)
            throw new APIError('UNAUTHORIZED', { message: 'Desen hatalı. Lütfen yeniden dene.', code: 'INVALID_PATTERN' })
          }

          const consumed = await ctx.context.internalAdapter.consumeVerificationValue(identifier)
          if (!consumed || consumed.value !== challenge.value) {
            expireCookie(ctx, twoFactorCookie)
            throw new APIError('UNAUTHORIZED', { message: 'Giriş doğrulaması geçersiz.', code: 'INVALID_TWO_FACTOR_COOKIE' })
          }

          const user = await ctx.context.internalAdapter.findUserById(challenge.value)
          if (!user) {
            throw new APIError('UNAUTHORIZED', { message: 'Hesap bulunamadı.', code: 'USER_NOT_FOUND' })
          }
          const dontRemember = await ctx.getSignedCookie(
            ctx.context.authCookies.dontRememberToken.name,
            ctx.context.secret,
          )
          const session = await ctx.context.internalAdapter.createSession(challenge.value, Boolean(dontRemember))
          if (!session) {
            throw new APIError('INTERNAL_SERVER_ERROR', { message: 'Oturum başlatılamadı.', code: 'FAILED_TO_CREATE_SESSION' })
          }
          await setSessionCookie(ctx, { session, user })
          expireCookie(ctx, twoFactorCookie)
          await ctx.context.internalAdapter.deleteVerificationByIdentifier(attemptsKey).catch(() => {})
          return ctx.json({ ok: true })
        },
      ),
    },
    schema: {
      patternCredential: {
        fields: {
          userId: {
            type: 'string',
            required: true,
            returned: false,
            references: { model: 'user', field: 'id' },
            index: true,
          },
          patternHash: {
            type: 'string',
            required: true,
            returned: false,
          },
        },
      },
    },
    rateLimit: [
      {
        pathMatcher(path: string) {
          return path.startsWith('/pattern/')
        },
        window: 10,
        max: 5,
      },
    ],
  } satisfies BetterAuthPlugin
}
