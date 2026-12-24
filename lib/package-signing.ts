import 'server-only'
import { createHash, createPublicKey, timingSafeEqual, verify } from 'node:crypto'

const packageHostSuffix = '.public.blob.vercel-storage.com'
const maximumPackageSize = 250 * 1024 * 1024

type SignatureInput = {
  packageUrl: string
  expectedSha256: string
  signature: string
  publicKeyPem: string
}

type DigestSignatureInput = Pick<SignatureInput, 'expectedSha256' | 'signature' | 'publicKeyPem'>

export function verifyDeveloperDigestSignature({ expectedSha256, signature, publicKeyPem }: DigestSignatureInput) {
  if (!/^[a-f0-9]{64}$/i.test(expectedSha256) || !/^[A-Za-z0-9_-]{86}$/.test(signature) || publicKeyPem.length > 2048) {
    throw new Error('Paket özeti, imza veya geliştirici anahtarı biçimi geçersiz.')
  }
  let publicKey: ReturnType<typeof createPublicKey>
  try {
    publicKey = createPublicKey(publicKeyPem)
  } catch {
    throw new Error('Geliştirici açık anahtarı geçerli değil.')
  }
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('Yalnızca Ed25519 geliştirici anahtarları desteklenir.')
  const digest = Buffer.from(expectedSha256, 'hex')
  const signatureBytes = Buffer.from(signature, 'base64url')
  if (signatureBytes.length !== 64 || !verify(null, digest, publicKey, signatureBytes)) throw new Error('Geliştirici imzası paket özeti için geçerli değil.')
  return true
}

export async function verifyDeveloperPackageSignature({ packageUrl, expectedSha256, signature, publicKeyPem }: SignatureInput) {
  let url: URL
  try {
    url = new URL(packageUrl)
  } catch {
    throw new Error('İmzalı paket adresi geçersiz.')
  }

  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || !url.hostname.endsWith(packageHostSuffix) || !url.pathname.includes('/packages/')) {
    throw new Error('İmzalı paket güvenli mağaza depolamasında değil.')
  }
  if (!/^[a-f0-9]{64}$/i.test(expectedSha256) || !/^[A-Za-z0-9_-]{86}$/.test(signature) || publicKeyPem.length > 2048) {
    throw new Error('Paket özeti, imza veya geliştirici anahtarı biçimi geçersiz.')
  }

  const response = await fetch(url, { cache: 'no-store', redirect: 'error' })
  if (!response.ok || !response.body) throw new Error('İmzalı paket indirilemedi.')
  const contentLength = Number(response.headers.get('content-length') ?? 0)
  if (contentLength > maximumPackageSize) {
    await response.body.cancel()
    throw new Error('Paket boyutu 250 MB sınırını aşıyor.')
  }

  const hash = createHash('sha256')
  const reader = response.body.getReader()
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maximumPackageSize) {
        await reader.cancel()
        throw new Error('Paket boyutu 250 MB sınırını aşıyor.')
      }
      hash.update(Buffer.from(value.buffer, value.byteOffset, value.byteLength))
    }
  } finally {
    reader.releaseLock()
  }

  const digest = hash.digest()
  const expectedDigest = Buffer.from(expectedSha256, 'hex')
  if (expectedDigest.length !== digest.length || !timingSafeEqual(expectedDigest, digest)) {
    throw new Error('Paket içeriği imzalanan SHA-256 özetiyle eşleşmiyor.')
  }

  let publicKey: ReturnType<typeof createPublicKey>
  try {
    publicKey = createPublicKey(publicKeyPem)
  } catch {
    throw new Error('Geliştirici açık anahtarı geçerli değil.')
  }
  if (publicKey.asymmetricKeyType !== 'ed25519') throw new Error('Yalnızca Ed25519 geliştirici anahtarları desteklenir.')

  const signatureBytes = Buffer.from(signature, 'base64url')
  if (signatureBytes.length !== 64 || !verify(null, digest, publicKey, signatureBytes)) {
    throw new Error('Geliştirici imzası paket içeriği için geçerli değil.')
  }

  return { sha256: digest.toString('hex'), verified: true }
}
