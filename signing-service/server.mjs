#!/usr/bin/env node
/**
 * BANPAN isolated Windows Signing Service.
 *
 * Runs on an isolated Windows host that owns the code-signing certificate (PFX or HSM/CNG-backed
 * certificate in the Windows certificate store). Vercel never runs SignTool directly: this service
 * exposes an HMAC-authenticated HTTPS API that downloads a store package, signs it with
 * Microsoft SignTool (SHA-256 + RFC 3161 timestamp), verifies it with `signtool verify`, and
 * publishes the signed artifact for the store backend to stream to users.
 *
 * Required environment:
 *   SIGNING_SERVICE_SECRET              HMAC shared secret with the Next.js backend
 *   BANPAN_CODESIGN_CERT_THUMBPRINT     Certificate thumbprint in Windows cert store (HSM/CNG), OR
 *   BANPAN_CODESIGN_PFX_PATH            Path to a PFX code-signing certificate
 *   BANPAN_CODESIGN_PFX_PASSWORD        PFX password (never committed to source)
 *   SIGNING_PUBLIC_BASE_URL             Public HTTPS base URL of this service (for signedUrl)
 * Optional:
 *   SIGNING_SERVICE_KEY_ID              default: banpan-store
 *   SIGNING_SERVICE_HOST / _PORT        default: 127.0.0.1 / 8787
 *   SIGNING_TIMESTAMP_URL               default: http://timestamp.digicert.com
 *   SIGNING_ARTIFACT_DIR                default: ./artifacts
 *   SIGNING_ALLOWED_SOURCE_HOSTS        comma-separated allowlist for sourceUrl hosts (default: any https)
 *   SIGNING_TLS_CERT_PATH / _KEY_PATH   enable native HTTPS (otherwise bind loopback behind TLS proxy)
 */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { createReadStream, createWriteStream, existsSync, mkdirSync, rmSync, promises as fs } from 'node:fs'
import { once } from 'node:events'
import { tmpdir } from 'node:os'
import path from 'node:path'
import http from 'node:http'
import https from 'node:https'
import { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'

const execFileAsync = promisify(execFile)
const scriptDir = path.dirname(fileURLToPath(import.meta.url))

const CONFIG = {
  keyId: process.env.SIGNING_SERVICE_KEY_ID?.trim() || 'banpan-store',
  secret: process.env.SIGNING_SERVICE_SECRET?.trim() || '',
  host: process.env.SIGNING_SERVICE_HOST?.trim() || '127.0.0.1',
  port: Number(process.env.SIGNING_SERVICE_PORT || 8787),
  thumbprint: (process.env.BANPAN_CODESIGN_CERT_THUMBPRINT || '').replace(/\s+/g, '').toUpperCase(),
  pfxPath: process.env.BANPAN_CODESIGN_PFX_PATH?.trim() || '',
  pfxPassword: process.env.BANPAN_CODESIGN_PFX_PASSWORD || '',
  certificateProvider: process.env.BANPAN_CODESIGN_PROVIDER?.trim() || '',
  signToolPath: process.env.SIGNTOOL_PATH?.trim() || 'signtool.exe',
  timestampUrl: process.env.SIGNING_TIMESTAMP_URL?.trim() || 'http://timestamp.digicert.com',
  publicBaseUrl: (process.env.SIGNING_PUBLIC_BASE_URL?.trim() || 'http://localhost:8787').replace(/\/+$/, ''),
  artifactDir: process.env.SIGNING_ARTIFACT_DIR?.trim() || path.join(scriptDir, 'artifacts'),
  allowedSourceHosts: (process.env.SIGNING_ALLOWED_SOURCE_HOSTS || '').split(',').map((host) => host.trim().toLowerCase()).filter(Boolean),
  tlsCertPath: process.env.SIGNING_TLS_CERT_PATH?.trim() || '',
  tlsKeyPath: process.env.SIGNING_TLS_KEY_PATH?.trim() || '',
}

const MAX_SOURCE_BYTES = 300 * 1024 * 1024
const MAX_JSON_BYTES = 64 * 1024
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000
const ARTIFACT_TOKEN_PATTERN = /^[a-f0-9]{32}$/

mkdirSync(CONFIG.artifactDir, { recursive: true })

class ServiceError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function sha256Text(value) {
  return createHash('sha256').update(value).digest('hex')
}

function redact(text) {
  if (!CONFIG.pfxPassword) return text
  return String(text).split(CONFIG.pfxPassword).join('***')
}

function certificateProvider() {
  if (CONFIG.certificateProvider) return CONFIG.certificateProvider
  return CONFIG.thumbprint ? 'hsm' : 'pfx'
}

function buildSignerArgs(filePath, publisher, timestampUrl) {
  const description = publisher || 'BANPAN Store Go'
  const commonTail = ['/tr', timestampUrl, '/td', 'SHA256', '/d', description]
  if (CONFIG.thumbprint) {
    return ['sign', '/fd', 'SHA256', '/sha1', CONFIG.thumbprint, ...commonTail, filePath]
  }
  if (CONFIG.pfxPath) {
    return ['sign', '/fd', 'SHA256', '/f', CONFIG.pfxPath, '/p', CONFIG.pfxPassword, ...commonTail, filePath]
  }
  throw new ServiceError(503, 'CERTIFICATE_NOT_FOUND', 'Kod imzalama sertifikası yapılandırılmadı. BANPAN_CODESIGN_CERT_THUMBPRINT veya BANPAN_CODESIGN_PFX_PATH ayarlayın.')
}

async function runSignTool(args, timeoutMs = 300000) {
  try {
    const { stdout, stderr } = await execFileAsync(CONFIG.signToolPath, args, { timeout: timeoutMs, windowsHide: true, maxBuffer: 10 * 1024 * 1024 })
    return { exitCode: 0, output: redact(`${stdout}\n${stderr}`) }
  } catch (error) {
    const output = redact(`${error.stdout ?? ''}\n${error.stderr ?? ''}\n${error.message ?? ''}`)
    return { exitCode: typeof error.code === 'number' ? error.code : 1, output }
  }
}

async function isSignToolAvailable() {
  if (path.isAbsolute(CONFIG.signToolPath) || CONFIG.signToolPath.includes(path.sep)) return existsSync(CONFIG.signToolPath)
  try {
    await execFileAsync(process.platform === 'win32' ? 'where' : 'which', [CONFIG.signToolPath], { timeout: 5000 })
    return true
  } catch {
    return false
  }
}

async function runPowerShell(script, extraEnv = {}) {
  if (process.platform !== 'win32') throw new ServiceError(503, 'CERTIFICATE_NOT_FOUND', 'Sertifika sorgusu yalnızca Windows imzalama servisinde yapılabilir.')
  const { stdout } = await execFileAsync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    timeout: 30000,
    windowsHide: true,
    env: { ...process.env, ...extraEnv },
    maxBuffer: 4 * 1024 * 1024,
  })
  return stdout.trim()
}

function normalizeCertificate(raw) {
  if (!raw || typeof raw !== 'object') return null
  const thumbprint = String(raw.Thumbprint ?? '').replace(/\s+/g, '').toUpperCase()
  const subject = String(raw.Subject ?? '')
  if (!thumbprint || !subject) return null
  const toIso = (value) => {
    if (!value) return null
    const match = /\/Date\((-?\d+)\)\//.exec(String(value))
    if (match) return new Date(Number(match[1])).toISOString()
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
  }
  return {
    thumbprint,
    subject,
    issuer: String(raw.Issuer ?? ''),
    serialNumber: String(raw.SerialNumber ?? ''),
    notBefore: toIso(raw.NotBefore),
    notAfter: toIso(raw.NotAfter),
    provider: certificateProvider(),
    isDefault: true,
  }
}

async function listCertificates() {
  if (process.platform !== 'win32') return []
  const certificates = []
  if (CONFIG.thumbprint) {
    const script = `
      $certs = @()
      foreach ($store in @('Cert:\\LocalMachine\\My', 'Cert:\\CurrentUser\\My')) {
        $c = Get-ChildItem -Path ($store + '\\' + $env:BANPAN_THUMBPRINT) -ErrorAction SilentlyContinue
        if ($c) { $certs += $c }
      }
      @($certs) | Select-Object Subject,Issuer,Thumbprint,SerialNumber,NotBefore,NotAfter | ConvertTo-Json -Compress -Depth 3
    `
    try {
      const output = await runPowerShell(script, { BANPAN_THUMBPRINT: CONFIG.thumbprint })
      const parsed = output ? JSON.parse(output) : []
      for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
        const normalized = normalizeCertificate(item)
        if (normalized) certificates.push(normalized)
      }
    } catch {
      // Fall through: the certificate may still be usable by SignTool even if enumeration fails.
    }
  }
  if (CONFIG.pfxPath && existsSync(CONFIG.pfxPath)) {
    const script = `
      $secure = ConvertTo-SecureString $env:BANPAN_PFX_PASSWORD -AsPlainText -Force
      $cert = Get-PfxCertificate -FilePath $env:BANPAN_PFX_PATH -Password $secure
      @($cert) | Select-Object Subject,Issuer,Thumbprint,SerialNumber,NotBefore,NotAfter | ConvertTo-Json -Compress -Depth 3
    `
    try {
      const output = await runPowerShell(script, { BANPAN_PFX_PATH: CONFIG.pfxPath, BANPAN_PFX_PASSWORD: CONFIG.pfxPassword })
      const parsed = output ? JSON.parse(output) : []
      for (const item of Array.isArray(parsed) ? parsed : [parsed]) {
        const normalized = normalizeCertificate(item)
        if (normalized) certificates.push(normalized)
      }
    } catch {
      // Reported via /v1/health certificateCount.
    }
  }
  return certificates
}

function assertAllowedSource(sourceUrl) {
  let url
  try {
    url = new URL(sourceUrl)
  } catch {
    throw new ServiceError(400, 'SOURCE_UNREACHABLE', 'sourceUrl geçerli değil.')
  }
  const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
  if (url.protocol !== 'https:' && !(isLocal && process.env.NODE_ENV !== 'production')) {
    throw new ServiceError(400, 'SOURCE_UNREACHABLE', 'sourceUrl HTTPS olmalıdır.')
  }
  if (url.username || url.password || url.hash) throw new ServiceError(400, 'SOURCE_UNREACHABLE', 'sourceUrl kimlik bilgisi veya fragment içeremez.')
  if (CONFIG.allowedSourceHosts.length > 0 && !CONFIG.allowedSourceHosts.includes(url.hostname.toLowerCase())) {
    throw new ServiceError(400, 'SOURCE_UNREACHABLE', 'sourceUrl izin verilen kaynak alan adlarında değil.')
  }
  return url
}

async function downloadSource(sourceUrl, destPath, expectedSha256) {
  const url = assertAllowedSource(sourceUrl)
  let response
  try {
    response = await fetch(url, { cache: 'no-store', redirect: 'error' })
  } catch {
    throw new ServiceError(502, 'SOURCE_UNREACHABLE', 'Kaynak paket indirilemedi.')
  }
  if (!response.ok || !response.body) throw new ServiceError(502, 'SOURCE_UNREACHABLE', `Kaynak paket indirilemedi (HTTP ${response.status}).`)
  const contentLength = Number(response.headers.get('content-length') ?? 0)
  if (contentLength > MAX_SOURCE_BYTES) throw new ServiceError(413, 'SOURCE_UNREACHABLE', 'Kaynak paket boyut sınırını aşıyor.')
  const hash = createHash('sha256')
  let total = 0
  const output = createWriteStream(destPath)
  try {
    for await (const chunk of Readable.fromWeb(response.body)) {
      const buffer = Buffer.from(chunk)
      total += buffer.length
      if (total > MAX_SOURCE_BYTES) throw new ServiceError(413, 'SOURCE_UNREACHABLE', 'Kaynak paket boyut sınırını aşıyor.')
      hash.update(buffer)
      if (!output.write(buffer)) await once(output, 'drain')
    }
  } finally {
    await new Promise((resolve) => output.end(resolve))
  }
  const digest = hash.digest('hex')
  if (expectedSha256 && digest !== expectedSha256.toLowerCase()) {
    throw new ServiceError(422, 'SOURCE_INTEGRITY_FAILED', 'Kaynak paket SHA-256 özeti beklenen değerle eşleşmiyor.')
  }
  return digest
}

async function hashFile(filePath) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(filePath)) hash.update(chunk)
  return hash.digest('hex')
}

function parseVerifySubject(output) {
  const match = /Issued to:\s*(.+)/i.exec(output)
  return match ? match[1].trim() : undefined
}

async function handleSign(body) {
  const { jobId, sourceUrl, fileName, fileType, publisher, sha256Before, timestampUrl } = body ?? {}
  if (typeof jobId !== 'string' || !/^[A-Za-z0-9_-]{6,80}$/.test(jobId)) throw new ServiceError(400, 'SIGN_FAILED', 'jobId geçersiz.')
  if (typeof sourceUrl !== 'string' || typeof fileName !== 'string') throw new ServiceError(400, 'SIGN_FAILED', 'sourceUrl ve fileName zorunlu.')
  if (!['exe', 'dll', 'msix'].includes(fileType)) throw new ServiceError(400, 'UNSUPPORTED_FILE_TYPE', 'Yalnızca EXE, DLL ve MSIX desteklenir.')
  if (!/^[a-f0-9]{64}$/i.test(String(sha256Before ?? ''))) throw new ServiceError(400, 'SIGN_FAILED', 'sha256Before geçersiz.')
  if (!(await isSignToolAvailable())) throw new ServiceError(503, 'SIGNTOOL_MISSING', 'Microsoft SignTool bu Windows hostunda bulunamadı.')
  if (!CONFIG.thumbprint && !(CONFIG.pfxPath && existsSync(CONFIG.pfxPath))) throw new ServiceError(503, 'CERTIFICATE_NOT_FOUND', 'Kod imzalama sertifikası yapılandırılmadı.')

  const extension = path.extname(fileName).toLowerCase().replace('.', '')
  if (extension !== fileType) throw new ServiceError(400, 'UNSUPPORTED_FILE_TYPE', 'Dosya uzantısı ve türü uyuşmuyor.')
  const safeName = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120) || `package.${fileType}`
  const workDir = await fs.mkdtemp(path.join(tmpdir(), 'banpan-sign-'))
  const sourcePath = path.join(workDir, `source-${safeName}`)
  try {
    const downloadedDigest = await downloadSource(sourceUrl, sourcePath, sha256Before)
    const effectiveTimestampUrl = typeof timestampUrl === 'string' && /^https?:\/\//i.test(timestampUrl) ? timestampUrl : CONFIG.timestampUrl
    const signResult = await runSignTool(buildSignerArgs(sourcePath, typeof publisher === 'string' ? publisher : '', effectiveTimestampUrl))
    if (signResult.exitCode !== 0) {
      const timedOut = /timestamp|rfc3161|tsp/i.test(signResult.output) || /0x800B0101|0x80070057/i.test(signResult.output)
      throw new ServiceError(422, timedOut ? 'TIMESTAMP_FAILED' : 'SIGN_FAILED', `SignTool imzalama başarısız oldu (çıkış kodu ${signResult.exitCode}). ${signResult.output.slice(-1200)}`)
    }
    const verifyResult = await runSignTool(['verify', '/pa', '/v', sourcePath], 120000)
    if (verifyResult.exitCode !== 0) {
      throw new ServiceError(422, 'VERIFY_FAILED', `SignTool doğrulaması başarısız oldu (çıkış kodu ${verifyResult.exitCode}). ${verifyResult.output.slice(-1200)}`)
    }
    const certificates = await listCertificates()
    const certificate = certificates[0] ?? {
      thumbprint: CONFIG.thumbprint || 'UNKNOWN',
      subject: parseVerifySubject(verifyResult.output) || 'BANPAN Corporation',
      issuer: '',
      serialNumber: '',
      notBefore: null,
      notAfter: null,
      provider: certificateProvider(),
      isDefault: true,
    }
    const sha256After = await hashFile(sourcePath)
    if (sha256After === downloadedDigest && process.env.SIGNING_ALLOW_UNCHANGED_ARTIFACT !== '1') {
      throw new ServiceError(422, 'SIGN_FAILED', 'İmzalama sonrası dosya değişmedi; imza eklenemedi.')
    }
    const timestampVerified = !/no timestamp|timestamp.*error/i.test(verifyResult.output)
    const token = randomBytes(16).toString('hex')
    const artifactDir = path.join(CONFIG.artifactDir, token)
    await fs.mkdir(artifactDir, { recursive: true })
    const artifactPath = path.join(artifactDir, safeName)
    await fs.copyFile(sourcePath, artifactPath)
    return {
      status: 'signed',
      serviceJobId: jobId,
      sha256After,
      signedUrl: `${CONFIG.publicBaseUrl}/v1/artifacts/${token}/${encodeURIComponent(safeName)}`,
      certificate,
      timestamp: { authority: CONFIG.timestampUrl, timestampedAt: new Date().toISOString(), verified: timestampVerified },
      verify: {
        status: 'valid',
        signToolExitCode: verifyResult.exitCode,
        message: 'SignTool verify /pa /v başarılı.',
        subject: certificate.subject,
        issuer: certificate.issuer,
        thumbprint: certificate.thumbprint,
        timestampedAt: new Date().toISOString(),
        rawReport: verifyResult.output.slice(0, 8000),
      },
    }
  } finally {
    await fs.rm(workDir, { recursive: true, force: true })
  }
}

async function handleVerify(body) {
  const { signedUrl, expectedSha256 } = body ?? {}
  if (typeof signedUrl !== 'string') throw new ServiceError(400, 'VERIFY_FAILED', 'signedUrl zorunlu.')
  if (!(await isSignToolAvailable())) throw new ServiceError(503, 'SIGNTOOL_MISSING', 'Microsoft SignTool bu Windows hostunda bulunamadı.')
  const workDir = await fs.mkdtemp(path.join(tmpdir(), 'banpan-verify-'))
  const targetPath = path.join(workDir, 'artifact.bin')
  try {
    const digest = await downloadSource(signedUrl, targetPath, typeof expectedSha256 === 'string' ? expectedSha256 : undefined)
    const result = await runSignTool(['verify', '/pa', '/v', targetPath], 120000)
    return {
      status: result.exitCode === 0 ? 'valid' : 'invalid',
      signToolExitCode: result.exitCode,
      message: result.exitCode === 0 ? 'SignTool verify /pa /v başarılı.' : 'SignTool verify /pa /v başarısız.',
      subject: parseVerifySubject(result.output),
      timestampedAt: new Date().toISOString(),
      rawReport: result.output.slice(0, 8000),
      sha256: digest,
    }
  } finally {
    await fs.rm(workDir, { recursive: true, force: true })
  }
}

function verifyHmac(request, bodyText) {
  const keyId = request.headers['x-banpan-key-id']
  const timestamp = request.headers['x-banpan-timestamp']
  const provided = request.headers['x-banpan-signature']
  const contentSha = request.headers['x-banpan-content-sha256']
  if (!keyId || !timestamp || !provided) throw new ServiceError(401, 'SERVICE_UNAUTHORIZED', 'İmzalama isteği kimlik doğrulaması başlıklarından yoksun.')
  if (String(keyId) !== CONFIG.keyId) throw new ServiceError(401, 'SERVICE_UNAUTHORIZED', 'Bilinmeyen imzalama servisi anahtar kimliği.')
  const bodyHash = sha256Text(bodyText)
  if (String(contentSha ?? '') !== bodyHash) throw new ServiceError(400, 'SERVICE_REJECTED', 'İstek gövdesi SHA-256 başlığıyla eşleşmiyor.')
  const timestampNumber = Number(timestamp)
  if (!Number.isFinite(timestampNumber) || Math.abs(Date.now() - timestampNumber) > MAX_CLOCK_SKEW_MS) throw new ServiceError(401, 'SERVICE_UNAUTHORIZED', 'İmzalama isteği zaman damgası penceresi dışında.')
  const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
  const canonical = `${request.method}\n${pathname}\n${String(timestamp)}\n${bodyHash}`
  const expected = createHmac('sha256', CONFIG.secret).update(canonical).digest('hex')
  const providedBuffer = Buffer.from(String(provided))
  const expectedBuffer = Buffer.from(expected)
  if (providedBuffer.length !== expectedBuffer.length || !timingSafeEqual(providedBuffer, expectedBuffer)) {
    throw new ServiceError(401, 'SERVICE_UNAUTHORIZED', 'İmzalama servisi istek imzası geçersiz.')
  }
}

async function readJsonBody(request) {
  const chunks = []
  let total = 0
  for await (const chunk of request) {
    total += chunk.length
    if (total > MAX_JSON_BYTES) throw new ServiceError(413, 'SERVICE_REJECTED', 'İstek gövdesi çok büyük.')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  if (!text) return { text: '', json: {} }
  try {
    return { text, json: JSON.parse(text) }
  } catch {
    throw new ServiceError(400, 'SERVICE_REJECTED', 'İstek gövdesi geçerli JSON değil.')
  }
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload)
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(body), 'cache-control': 'no-store' })
  response.end(body)
}

async function serveArtifact(response, pathname) {
  const match = /^\/v1\/artifacts\/([a-f0-9]{32})\/([^/]+)$/.exec(pathname)
  if (!match || !ARTIFACT_TOKEN_PATTERN.test(match[1])) {
    sendJson(response, 404, { code: 'SERVICE_REJECTED', error: 'Artefakt bulunamadı.' })
    return
  }
  const fileName = path.basename(decodeURIComponent(match[2]))
  const filePath = path.join(CONFIG.artifactDir, match[1], fileName)
  if (!existsSync(filePath)) {
    sendJson(response, 404, { code: 'SERVICE_REJECTED', error: 'Artefakt bulunamadı.' })
    return
  }
  const stat = await fs.stat(filePath)
  response.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': stat.size, 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' })
  createReadStream(filePath).pipe(response)
}

async function requestHandler(request, response) {
  try {
    const pathname = new URL(request.url ?? '/', 'http://localhost').pathname
    if (request.method === 'GET' && pathname.startsWith('/v1/artifacts/')) {
      await serveArtifact(response, pathname)
      return
    }
    if (!CONFIG.secret) throw new ServiceError(503, 'SERVICE_NOT_CONFIGURED', 'SIGNING_SERVICE_SECRET yapılandırılmadı.')
    if (request.method === 'GET' && pathname === '/v1/health') {
      verifyHmac(request, '')
      const signToolAvailable = await isSignToolAvailable()
      let certificateCount = 0
      try {
        certificateCount = (await listCertificates()).length
      } catch {
        certificateCount = 0
      }
      sendJson(response, 200, {
        status: signToolAvailable && certificateCount > 0 ? 'ok' : 'degraded',
        service: 'banpan-windows-signing-service',
        signToolAvailable,
        timestampAuthority: CONFIG.timestampUrl,
        certificateCount,
        ...(signToolAvailable ? {} : { message: 'SignTool bulunamadı.' }),
      })
      return
    }
    if (request.method === 'GET' && pathname === '/v1/certificates') {
      verifyHmac(request, '')
      const certificates = await listCertificates()
      sendJson(response, 200, { certificates })
      return
    }
    if (request.method === 'POST' && pathname === '/v1/sign') {
      const { text, json } = await readJsonBody(request)
      verifyHmac(request, text)
      const result = await handleSign(json)
      sendJson(response, 200, result)
      return
    }
    if (request.method === 'POST' && pathname === '/v1/verify') {
      const { text, json } = await readJsonBody(request)
      verifyHmac(request, text)
      const result = await handleVerify(json)
      sendJson(response, 200, result)
      return
    }
    sendJson(response, 404, { code: 'SERVICE_REJECTED', error: 'Uç nokta bulunamadı.' })
  } catch (error) {
    if (error instanceof ServiceError) {
      sendJson(response, error.status, { code: error.code, error: error.message })
      return
    }
    console.error('[signing-service] unexpected error', error)
    sendJson(response, 500, { code: 'SIGN_FAILED', error: 'İmzalama servisinde beklenmeyen bir hata oluştu.' })
  }
}

if (!CONFIG.secret) {
  console.warn('[signing-service] SIGNING_SERVICE_SECRET is not set; all authenticated endpoints will reject requests.')
}

const server = CONFIG.tlsCertPath && CONFIG.tlsKeyPath
  ? https.createServer({ cert: await fs.readFile(CONFIG.tlsCertPath), key: await fs.readFile(CONFIG.tlsKeyPath) }, requestHandler)
  : http.createServer(requestHandler)

server.listen(CONFIG.port, CONFIG.host, () => {
  console.log(`[signing-service] listening on ${CONFIG.tlsCertPath ? 'https' : 'http'}://${CONFIG.host}:${CONFIG.port}`)
})

process.on('SIGTERM', () => {
  server.close(() => process.exit(0))
})
