import { betterAuth } from 'better-auth'
import { passkey } from '@better-auth/passkey'
import { twoFactor } from 'better-auth/plugins'
import { pool } from '@/lib/db'
import { PARTNER_PORTAL_ORIGIN, STORE_PORTAL_ORIGIN } from '@/lib/developer-portal'
import { patternAuth } from '@/lib/pattern-auth'

const staticBaseURL = process.env.BETTER_AUTH_URL ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : process.env.V0_RUNTIME_URL)

// The v0 preview host changes per workspace, so passkeys (rpID) and cookies must follow the request host in development.
const baseURL = process.env.NODE_ENV === 'development'
  ? { allowedHosts: ['localhost:3000', '*.v0.build'], fallback: staticBaseURL ?? 'http://localhost:3000' }
  : staticBaseURL

export const auth = betterAuth({
  database: pool,
  baseURL,
  emailAndPassword: { enabled: true, autoSignIn: true, revokeSessionsOnPasswordReset: true },
  appName: 'BANPAN Store Go',
  plugins: [passkey(), twoFactor({ issuer: 'BANPAN Store Go' }), patternAuth()],
  trustedOrigins: (request) => {
    const origins = [
      PARTNER_PORTAL_ORIGIN,
      STORE_PORTAL_ORIGIN,
      process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
      process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : undefined,
      process.env.BETTER_AUTH_URL,
    ]

    if (process.env.NODE_ENV === 'development') {
      origins.push('http://localhost:3000', process.env.V0_RUNTIME_URL, process.env.V0_DEV_APP_URL, process.env.V0_BUILD_URL, process.env.V0_SANDBOX_URL)
      const requestOrigin = request?.headers.get('origin')
      if (requestOrigin && /^https:\/\/[a-z0-9-]+\.v0\.build$/i.test(requestOrigin)) origins.push(requestOrigin)
    }

    return origins
  },
  session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
  ...(process.env.NODE_ENV === 'development' ? { advanced: { trustedProxyHeaders: true, defaultCookieAttributes: { sameSite: 'none' as const, secure: true } } } : {}),
})
