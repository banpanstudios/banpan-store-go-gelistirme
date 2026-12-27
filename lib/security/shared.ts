import { createHash, createPublicKey } from 'node:crypto'

export function sha256Hex(data: Uint8Array | string) {
  return createHash('sha256').update(data).digest('hex')
}

export function toBase64Url(bytes: Uint8Array) {
  return Buffer.from(bytes).toString('base64url')
}

export function fromBase64Url(value: string) {
  return Buffer.from(value, 'base64url')
}

export function stableStringify(value: unknown): string {
  if (value === null) return 'null'
  if (typeof value === 'number' || typeof value === 'boolean') return JSON.stringify(value)
  if (typeof value === 'string') return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map((item) => stableStringify(item === undefined ? null : item)).join(',')}]`
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    const keys = Object.keys(record).filter((key) => record[key] !== undefined).sort()
    return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`
  }
  return 'null'
}

export function normalizePem(value: string) {
  const normalized = value.replace(/\\n/g, '\n').trim()
  return normalized.endsWith('\n') ? normalized : `${normalized}\n`
}

export function ed25519PublicKeyFromPem(publicKeyPem: string) {
  const key = createPublicKey(normalizePem(publicKeyPem))
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Yalnızca Ed25519 anahtarları desteklenir.')
  const der = key.export({ type: 'spki', format: 'der' }) as Buffer
  const pem = key.export({ type: 'spki', format: 'pem' }).toString()
  return { key, der, pem, fingerprint: sha256Hex(der) }
}

export function publicKeyFingerprint(publicKeyPem: string) {
  return ed25519PublicKeyFromPem(publicKeyPem).fingerprint
}

export function isValidEd25519PublicKeyPem(publicKeyPem: string) {
  try {
    ed25519PublicKeyFromPem(publicKeyPem)
    return true
  } catch {
    return false
  }
}

export function shortFingerprint(fingerprint: string) {
  const clean = fingerprint.replace(/^sha256:/i, '')
  return `${clean.slice(0, 8)}…${clean.slice(-8)}`
}
