import { createHash, createHmac } from 'node:crypto'

export type SigningServiceErrorCode =
  | 'SERVICE_NOT_CONFIGURED'
  | 'SERVICE_OFFLINE'
  | 'SERVICE_UNAUTHORIZED'
  | 'CERTIFICATE_NOT_FOUND'
  | 'SIGNTOOL_MISSING'
  | 'TIMESTAMP_FAILED'
  | 'SIGN_FAILED'
  | 'VERIFY_FAILED'
  | 'PUBLISHER_MISMATCH'
  | 'SOURCE_UNREACHABLE'
  | 'UNSUPPORTED_FILE_TYPE'
  | 'INVALID_RESPONSE'
  | 'SERVICE_REJECTED'

const knownCodes: SigningServiceErrorCode[] = [
  'SERVICE_NOT_CONFIGURED',
  'SERVICE_OFFLINE',
  'SERVICE_UNAUTHORIZED',
  'CERTIFICATE_NOT_FOUND',
  'SIGNTOOL_MISSING',
  'TIMESTAMP_FAILED',
  'SIGN_FAILED',
  'VERIFY_FAILED',
  'PUBLISHER_MISMATCH',
  'SOURCE_UNREACHABLE',
  'UNSUPPORTED_FILE_TYPE',
  'INVALID_RESPONSE',
  'SERVICE_REJECTED',
]

export class SigningServiceError extends Error {
  readonly code: SigningServiceErrorCode
  readonly status: number | undefined

  constructor(code: SigningServiceErrorCode, message: string, status?: number) {
    super(message)
    this.name = 'SigningServiceError'
    this.code = code
    this.status = status
  }
}

export type SigningServiceConfig = {
  baseUrl: string
  keyId: string
  secret: string
  timestampUrl: string
  timeoutMs: number
}

export type SigningServiceCertificate = {
  thumbprint: string
  subject: string
  issuer: string
  serialNumber: string
  notBefore: string | null
  notAfter: string | null
  provider: 'pfx' | 'hsm' | 'pkcs11' | 'azure_key_vault'
  isDefault: boolean
}

export type AuthenticodeSignInput = {
  jobId: string
  sourceUrl: string
  fileName: string
  fileType: 'exe' | 'dll' | 'msix'
  publisher: string
  sha256Before: string
  timestampUrl?: string
}

export type AuthenticodeVerifyReport = {
  status: 'valid' | 'invalid'
  signToolExitCode?: number | null
  message?: string
  subject?: string
  issuer?: string
  thumbprint?: string
  timestampedAt?: string | null
  rawReport?: string
}

export type AuthenticodeSignResult = {
  status: 'signed'
  serviceJobId: string
  sha256After: string
  signedUrl: string
  certificate: SigningServiceCertificate
  timestamp: { authority: string; timestampedAt: string | null; verified: boolean }
  verify: AuthenticodeVerifyReport
}

export type SigningServiceHealth = {
  status: 'ok' | 'degraded'
  service: string
  signToolAvailable: boolean
  timestampAuthority: string
  certificateCount?: number
  message?: string
}

export function getSigningServiceConfig(): SigningServiceConfig | null {
  const rawUrl = process.env.WINDOWS_SIGNING_SERVICE_URL?.trim()
  const secret = process.env.WINDOWS_SIGNING_SERVICE_SECRET?.trim()
  if (!rawUrl || !secret) return null
  let parsed: URL
  try {
    parsed = new URL(rawUrl)
  } catch {
    return null
  }
  const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'
  if (parsed.protocol !== 'https:' && !(isLocal && process.env.NODE_ENV !== 'production')) return null
  const timeout = Number(process.env.WINDOWS_SIGNING_TIMEOUT_MS ?? 120000)
  return {
    baseUrl: rawUrl.replace(/\/+$/, ''),
    keyId: process.env.WINDOWS_SIGNING_SERVICE_KEY_ID?.trim() || 'banpan-store',
    secret,
    timestampUrl: process.env.WINDOWS_SIGNING_TIMESTAMP_URL?.trim() || 'http://timestamp.digicert.com',
    timeoutMs: Number.isFinite(timeout) && timeout > 5000 ? timeout : 120000,
  }
}

export function isSigningServiceConfigured() {
  return getSigningServiceConfig() !== null
}

function requireConfig() {
  const config = getSigningServiceConfig()
  if (!config) {
    throw new SigningServiceError('SERVICE_NOT_CONFIGURED', 'Windows Signing Service yapılandırılmadı. WINDOWS_SIGNING_SERVICE_URL ve WINDOWS_SIGNING_SERVICE_SECRET ayarlanmadan Authenticode imzalama yapılamaz.')
  }
  return config
}

function mapErrorCode(code: unknown, status: number): SigningServiceErrorCode {
  if (typeof code === 'string' && (knownCodes as string[]).includes(code)) return code as SigningServiceErrorCode
  if (status === 401 || status === 403) return 'SERVICE_UNAUTHORIZED'
  if (status === 404) return 'CERTIFICATE_NOT_FOUND'
  if (status === 503 || status === 504) return 'SERVICE_OFFLINE'
  return 'SERVICE_REJECTED'
}

async function signedRequest<T>(config: SigningServiceConfig, method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const bodyText = body === undefined ? '' : JSON.stringify(body)
  const timestamp = Date.now().toString()
  const bodyHash = createHash('sha256').update(bodyText).digest('hex')
  const canonical = `${method}\n${path}\n${timestamp}\n${bodyHash}`
  const signature = createHmac('sha256', config.secret).update(canonical).digest('hex')
  let response: Response
  try {
    response = await fetch(`${config.baseUrl}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        'x-banpan-key-id': config.keyId,
        'x-banpan-timestamp': timestamp,
        'x-banpan-content-sha256': bodyHash,
        'x-banpan-signature': signature,
      },
      body: method === 'GET' ? undefined : bodyText,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(config.timeoutMs),
    })
  } catch {
    throw new SigningServiceError('SERVICE_OFFLINE', 'Windows imzalama servisine ulaşılamıyor. Servis çevrimdışı olabilir veya ağ bağlantısı kesilmiş.')
  }
  const text = await response.text()
  let json: unknown = null
  try {
    json = text ? JSON.parse(text) : null
  } catch {
    json = null
  }
  if (!response.ok) {
    const record = (json && typeof json === 'object' ? json : {}) as { code?: unknown; error?: unknown }
    const code = mapErrorCode(record.code, response.status)
    const message = typeof record.error === 'string' && record.error.trim() ? record.error.trim() : `Windows imzalama servisi isteği reddetti (HTTP ${response.status}).`
    throw new SigningServiceError(code, message, response.status)
  }
  if (!json || typeof json !== 'object') {
    throw new SigningServiceError('INVALID_RESPONSE', 'Windows imzalama servisi geçersiz yanıt döndürdü.', response.status)
  }
  return json as T
}

export async function getSigningServiceHealth(): Promise<SigningServiceHealth> {
  const config = requireConfig()
  const payload = await signedRequest<SigningServiceHealth>(config, 'GET', '/v1/health')
  if (typeof payload.status !== 'string' || typeof payload.signToolAvailable !== 'boolean') {
    throw new SigningServiceError('INVALID_RESPONSE', 'İmzalama servisi sağlık yanıtı beklenen biçimde değil.')
  }
  return payload
}

export async function listSigningServiceCertificates(): Promise<SigningServiceCertificate[]> {
  const config = requireConfig()
  const payload = await signedRequest<{ certificates?: unknown }>(config, 'GET', '/v1/certificates')
  if (!Array.isArray(payload.certificates)) {
    throw new SigningServiceError('INVALID_RESPONSE', 'Sertifika listesi geçersiz biçimde döndü.')
  }
  return payload.certificates
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .map((item) => ({
      thumbprint: String(item.thumbprint ?? ''),
      subject: String(item.subject ?? ''),
      issuer: String(item.issuer ?? ''),
      serialNumber: String(item.serialNumber ?? ''),
      notBefore: typeof item.notBefore === 'string' ? item.notBefore : null,
      notAfter: typeof item.notAfter === 'string' ? item.notAfter : null,
      provider: (['pfx', 'hsm', 'pkcs11', 'azure_key_vault'].includes(String(item.provider)) ? String(item.provider) : 'pfx') as SigningServiceCertificate['provider'],
      isDefault: item.isDefault === true,
    }))
    .filter((certificate) => /^[A-Fa-f0-9]{16,64}$/.test(certificate.thumbprint.replace(/\s+/g, '')) && certificate.subject.length > 0)
}

function isAllowedArtifactUrl(value: string, config: SigningServiceConfig | null) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return false
  }
  if (url.username || url.password || url.hash) return false
  const configuredHosts = (process.env.WINDOWS_SIGNING_ARTIFACT_HOSTS ?? '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean)
  const serviceHost = config ? new URL(config.baseUrl).hostname.toLowerCase() : ''
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(isLocal && process.env.NODE_ENV !== 'production')) return false
  if (isLocal) return true
  const hostname = url.hostname.toLowerCase()
  return configuredHosts.includes(hostname) || (serviceHost.length > 0 && hostname === serviceHost)
}

export function isAllowedSignedArtifactUrl(value: string) {
  return isAllowedArtifactUrl(value, getSigningServiceConfig())
}

export async function signWindowsArtifact(input: AuthenticodeSignInput): Promise<AuthenticodeSignResult> {
  const config = requireConfig()
  if (!/^[a-f0-9]{64}$/i.test(input.sha256Before)) throw new SigningServiceError('SERVICE_REJECTED', 'İmzalama için SHA-256 özeti geçersiz.')
  if (!['exe', 'dll', 'msix'].includes(input.fileType)) throw new SigningServiceError('UNSUPPORTED_FILE_TYPE', 'Yalnızca EXE, DLL ve MSIX dosyaları Authenticode ile imzalanabilir.')
  const payload = await signedRequest<Record<string, unknown>>(config, 'POST', '/v1/sign', {
    jobId: input.jobId,
    sourceUrl: input.sourceUrl,
    fileName: input.fileName,
    fileType: input.fileType,
    publisher: input.publisher,
    sha256Before: input.sha256Before,
    timestampUrl: input.timestampUrl ?? config.timestampUrl,
  })
  if (payload.status !== 'signed') {
    throw new SigningServiceError('SIGN_FAILED', typeof payload.error === 'string' && payload.error ? payload.error : 'İmzalama servisi imzalı paket döndürmedi.')
  }
  const certificate = payload.certificate as Record<string, unknown> | undefined
  const timestamp = payload.timestamp as Record<string, unknown> | undefined
  const verify = payload.verify as Record<string, unknown> | undefined
  const sha256After = typeof payload.sha256After === 'string' ? payload.sha256After.toLowerCase() : ''
  const signedUrl = typeof payload.signedUrl === 'string' ? payload.signedUrl : ''
  if (!/^[a-f0-9]{64}$/.test(sha256After) || !isAllowedArtifactUrl(signedUrl, config)) {
    throw new SigningServiceError('INVALID_RESPONSE', 'İmzalama servisi imzalı dosya bilgisi veya SHA-256 özeti döndürmedi.')
  }
  if (!certificate || typeof certificate.subject !== 'string' || typeof certificate.thumbprint !== 'string' || certificate.subject.length === 0 || certificate.thumbprint.length === 0) {
    throw new SigningServiceError('INVALID_RESPONSE', 'İmzalama sertifikası bilgisi eksik.')
  }
  if (!verify || verify.status !== 'valid') {
    throw new SigningServiceError('VERIFY_FAILED', typeof verify?.message === 'string' && verify.message ? verify.message : 'SignTool doğrulaması imzalı dosyayı geçerli bulmadı.')
  }
  if (timestamp && timestamp.verified !== true) {
    throw new SigningServiceError('TIMESTAMP_FAILED', 'RFC 3161 zaman damgası doğrulanamadı.')
  }
  return {
    status: 'signed',
    serviceJobId: typeof payload.serviceJobId === 'string' ? payload.serviceJobId : input.jobId,
    sha256After,
    signedUrl,
    certificate: {
      thumbprint: String(certificate.thumbprint ?? ''),
      subject: String(certificate.subject ?? ''),
      issuer: typeof certificate.issuer === 'string' ? certificate.issuer : '',
      serialNumber: typeof certificate.serialNumber === 'string' ? certificate.serialNumber : '',
      notBefore: typeof certificate.notBefore === 'string' ? certificate.notBefore : null,
      notAfter: typeof certificate.notAfter === 'string' ? certificate.notAfter : null,
      provider: (['pfx', 'hsm', 'pkcs11', 'azure_key_vault'].includes(String(certificate.provider)) ? String(certificate.provider) : 'pfx') as SigningServiceCertificate['provider'],
      isDefault: certificate.isDefault === true,
    },
    timestamp: {
      authority: typeof timestamp?.authority === 'string' ? timestamp.authority : config.timestampUrl,
      timestampedAt: typeof timestamp?.timestampedAt === 'string' ? timestamp.timestampedAt : null,
      verified: timestamp?.verified === true,
    },
    verify: {
      status: verify.status === 'valid' ? 'valid' : 'invalid',
      signToolExitCode: typeof verify.signToolExitCode === 'number' ? verify.signToolExitCode : null,
      message: typeof verify.message === 'string' ? verify.message : undefined,
      subject: typeof verify.subject === 'string' ? verify.subject : undefined,
      issuer: typeof verify.issuer === 'string' ? verify.issuer : undefined,
      thumbprint: typeof verify.thumbprint === 'string' ? verify.thumbprint : undefined,
      timestampedAt: typeof verify.timestampedAt === 'string' ? verify.timestampedAt : null,
      rawReport: typeof verify.rawReport === 'string' ? verify.rawReport.slice(0, 8000) : undefined,
    },
  }
}

export async function verifySignedArtifact(input: { signedUrl: string; expectedSha256: string }): Promise<AuthenticodeVerifyReport> {
  const config = requireConfig()
  if (!isAllowedArtifactUrl(input.signedUrl, config)) throw new SigningServiceError('SERVICE_REJECTED', 'Doğrulanacak imzalı dosya adresi güvenli alanda değil.')
  const payload = await signedRequest<Record<string, unknown>>(config, 'POST', '/v1/verify', { signedUrl: input.signedUrl, expectedSha256: input.expectedSha256 })
  return {
    status: payload.status === 'valid' ? 'valid' : 'invalid',
    signToolExitCode: typeof payload.signToolExitCode === 'number' ? payload.signToolExitCode : null,
    message: typeof payload.message === 'string' ? payload.message : undefined,
    subject: typeof payload.subject === 'string' ? payload.subject : undefined,
    issuer: typeof payload.issuer === 'string' ? payload.issuer : undefined,
    thumbprint: typeof payload.thumbprint === 'string' ? payload.thumbprint : undefined,
    timestampedAt: typeof payload.timestampedAt === 'string' ? payload.timestampedAt : null,
    rawReport: typeof payload.rawReport === 'string' ? payload.rawReport.slice(0, 8000) : undefined,
  }
}
