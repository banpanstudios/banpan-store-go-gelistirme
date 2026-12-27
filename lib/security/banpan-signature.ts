import { createPrivateKey, createPublicKey, sign as cryptoSign, verify as cryptoVerify } from 'node:crypto'
import { fromBase64Url, normalizePem, publicKeyFingerprint, stableStringify, toBase64Url } from './shared'

export type SignatureType = 'windows_authenticode' | 'pwa_ed25519'

export type BanpanSignaturePayload = {
  schema: 'banpan-storego-signature/v1'
  signatureType: SignatureType
  developerId: string
  publisherName: string
  packageSha256: string
  developerKeyFingerprint: string
  developerSignature: string
  appName?: string
  appVersion?: string
  issuedAt: string
}

export type CentralSigner = {
  keyId: string
  privateKeyPem: string
  publicKeyPem: string
  fingerprint: string
}

/**
 * Loads the central BANPAN Ed25519 signing identity from the environment. The private key is
 * never generated, logged, or persisted by the application: it must be provisioned into the
 * runtime secret store (or produced by an HSM/KMS signer) and is isolated from developer keys.
 */
export function loadCentralSigner(): CentralSigner | null {
  const rawPrivateKey = process.env.BANPAN_SIGNING_PRIVATE_KEY?.trim()
  if (!rawPrivateKey) return null
  try {
    const privateKey = createPrivateKey(normalizePem(rawPrivateKey))
    if (privateKey.asymmetricKeyType !== 'ed25519') return null
    const publicKeyPem = createPublicKey(privateKey).export({ type: 'spki', format: 'pem' }).toString()
    const fingerprint = publicKeyFingerprint(publicKeyPem)
    const keyId = process.env.BANPAN_SIGNING_KEY_ID?.trim() || `banpan-${fingerprint.slice(0, 16)}`
    return {
      keyId,
      privateKeyPem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
      publicKeyPem,
      fingerprint,
    }
  } catch {
    return null
  }
}

export function isCentralSignerConfigured() {
  return loadCentralSigner() !== null
}

export function buildBanpanPayload(fields: Omit<BanpanSignaturePayload, 'schema'>): BanpanSignaturePayload {
  return { schema: 'banpan-storego-signature/v1', ...fields }
}

export function signBanpanPayload(payload: BanpanSignaturePayload, privateKeyPem: string) {
  const privateKey = createPrivateKey(normalizePem(privateKeyPem))
  if (privateKey.asymmetricKeyType !== 'ed25519') throw new Error('Merkezi BANPAN imza anahtarı Ed25519 olmalıdır.')
  const signature = cryptoSign(null, Buffer.from(stableStringify(payload), 'utf8'), privateKey)
  return toBase64Url(signature)
}

export function verifyBanpanPayload(payload: BanpanSignaturePayload, signature: string, publicKeyPem: string) {
  try {
    if (!/^[A-Za-z0-9_-]{86}$/.test(signature)) return false
    const publicKey = createPublicKey(normalizePem(publicKeyPem))
    if (publicKey.asymmetricKeyType !== 'ed25519') return false
    const signatureBytes = fromBase64Url(signature)
    if (signatureBytes.length !== 64) return false
    return cryptoVerify(null, Buffer.from(stableStringify(payload), 'utf8'), publicKey, signatureBytes)
  } catch {
    return false
  }
}

export function readBanpanPublicKey() {
  const signer = loadCentralSigner()
  return signer?.publicKeyPem ?? null
}
