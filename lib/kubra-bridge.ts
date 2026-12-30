import { createHmac, timingSafeEqual } from 'node:crypto'

export type StoreGoLinkState = {
  purpose: 'storego-link' | 'storego-sso'
  kubraUserId?: string
  nonce: string
  callbackUrl: string
  expiresAt: number
}

export type StoreGoIdentityTicket = {
  purpose: 'storego-identity' | 'storego-sso'
  kubraUserId?: string
  storeGoUserId: string
  storeGoEmail: string
  storeGoName?: string
  emailVerified: true
  stateNonce: string
  ticketId: string
  expiresAt: number
}

function bridgeSecret() {
  const secret = process.env.KUBRA_OAUTH_CLIENT_SECRET
  if (!secret || secret.length < 32) throw new Error('KÜBRA bridge is not configured')
  return secret
}

function signatureFor(payload: string) {
  return createHmac('sha256', bridgeSecret()).update(payload).digest('base64url')
}

export function signBridgeToken(payload: Record<string, unknown>) {
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url')
  return `${encodedPayload}.${signatureFor(encodedPayload)}`
}

export function verifyBridgeToken<T extends { expiresAt: number }>(token: string | null | undefined): T | null {
  if (!token || token.length > 8192) return null
  const [encodedPayload, encodedSignature, extra] = token.split('.')
  if (!encodedPayload || !encodedSignature || extra) return null

  try {
    const expected = Buffer.from(signatureFor(encodedPayload), 'base64url')
    const received = Buffer.from(encodedSignature, 'base64url')
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null
    const payload = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as T
    if (!payload || typeof payload !== 'object' || !Number.isSafeInteger(payload.expiresAt) || payload.expiresAt <= Date.now()) return null
    return payload
  } catch {
    return null
  }
}

export function verifyKubraRequest(request: Request, rawBody: string) {
  const secret = bridgeSecret()
  const timestamp = request.headers.get('x-kubra-timestamp') ?? ''
  const nonce = request.headers.get('x-kubra-nonce') ?? ''
  const signature = request.headers.get('x-kubra-signature') ?? ''
  const timestampNumber = Number(timestamp)
  if (!/^\d{13}$/.test(timestamp) || !Number.isFinite(timestampNumber) || Math.abs(Date.now() - timestampNumber) > 90_000) return false
  if (!/^[0-9a-f-]{36}$/i.test(nonce) || signature.length > 200) return false

  const expected = createHmac('sha256', secret)
    .update(`${request.method}\n${new URL(request.url).pathname}\n${timestamp}\n${nonce}\n${rawBody}`)
    .digest('base64url')
  try {
    const expectedBytes = Buffer.from(expected, 'base64url')
    const receivedBytes = Buffer.from(signature, 'base64url')
    return expectedBytes.length === receivedBytes.length && timingSafeEqual(expectedBytes, receivedBytes)
  } catch {
    return false
  }
}
