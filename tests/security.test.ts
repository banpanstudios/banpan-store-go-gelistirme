import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash, createPrivateKey, generateKeyPairSync, sign as cryptoSign, verify as cryptoVerify } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import {
  analyzePackageBytes,
  detectPeKind,
} from '../lib/security/package-forensics'
import {
  buildBanpanPayload,
  loadCentralSigner,
  signBanpanPayload,
  verifyBanpanPayload,
} from '../lib/security/banpan-signature'
import { developerKeyFingerprint, publisherMatches } from '../lib/security/developer-identity'
import {
  getSigningServiceHealth,
  listSigningServiceCertificates,
  signWindowsArtifact,
  SigningServiceError,
} from '../lib/security/windows-signing-client'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function sha256Hex(data: Uint8Array | string) {
  return createHash('sha256').update(data).digest('hex')
}

function makeEd25519() {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  return {
    privatePem: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    publicPem: publicKey.export({ type: 'spki', format: 'pem' }).toString(),
  }
}

function crc32(buffer: Buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** Minimal real ZIP writer (stored entries) so forensics is exercised on genuine archives. */
function buildZip(entries: Record<string, string | Buffer>) {
  const locals: Buffer[] = []
  const centrals: Buffer[] = []
  let offset = 0
  const keys = Object.keys(entries)
  for (const name of keys) {
    const data = Buffer.isBuffer(entries[name]) ? entries[name] : Buffer.from(entries[name], 'utf8')
    const nameBytes = Buffer.from(name, 'utf8')
    const checksum = crc32(data)
    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0x0800, 6)
    local.writeUInt16LE(0, 8)
    local.writeUInt32LE(checksum, 14)
    local.writeUInt32LE(data.length, 18)
    local.writeUInt32LE(data.length, 22)
    local.writeUInt16LE(nameBytes.length, 26)
    local.writeUInt16LE(0, 28)
    locals.push(local, nameBytes, data)

    const central = Buffer.alloc(46)
    central.writeUInt32LE(0x02014b50, 0)
    central.writeUInt16LE(20, 4)
    central.writeUInt16LE(20, 6)
    central.writeUInt16LE(0x0800, 8)
    central.writeUInt16LE(0, 10)
    central.writeUInt32LE(checksum, 16)
    central.writeUInt32LE(data.length, 20)
    central.writeUInt32LE(data.length, 24)
    central.writeUInt16LE(nameBytes.length, 28)
    central.writeUInt32LE(offset, 42)
    centrals.push(central, nameBytes)
    offset += local.length + nameBytes.length + data.length
  }
  const cd = Buffer.concat(centrals)
  const eocd = Buffer.alloc(22)
  eocd.writeUInt32LE(0x06054b50, 0)
  eocd.writeUInt16LE(keys.length, 8)
  eocd.writeUInt16LE(keys.length, 10)
  eocd.writeUInt32LE(cd.length, 12)
  eocd.writeUInt32LE(offset, 16)
  return Buffer.concat([...locals, cd, eocd])
}

function msixZip(overrides: Record<string, string | Buffer | null> = {}) {
  const base: Record<string, string | Buffer | null> = {
    'storego-verification.txt': '175069',
    'AppxManifest.xml': `<?xml version="1.0" encoding="utf-8"?>
<Package xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10">
  <Identity Name="BANPAN.Demo" Publisher="CN=BANPAN Corporation" Version="1.2.3.0" ProcessorArchitecture="x64" />
  <Properties><DisplayName>BANPAN Demo</DisplayName></Properties>
</Package>`,
    'AppxBlockMap.xml': '<BlockMap xmlns="http://schemas.microsoft.com/appx/2010/blockmap" HashMethod="http://www.w3.org/2001/04/xmlenc#sha256"></BlockMap>',
    'AppxSignature.p7x': Buffer.from([1, 2, 3]),
    'Assets/app.exe': Buffer.from('not-a-real-pe'),
    'Assets/helper.dll': Buffer.from('not-a-real-pe'),
    'hidden-resources.pri': Buffer.from('resources'),
  }
  const merged = { ...base, ...overrides }
  const entries: Record<string, string | Buffer> = {}
  for (const [key, value] of Object.entries(merged)) if (value !== null) entries[key] = value
  return buildZip(entries)
}

function pwaZip(overrides: Record<string, string | Buffer | null> = {}) {
  const base: Record<string, string | Buffer | null> = {
    'storego-verification.txt': '175069',
    'index.html': '<!doctype html><html><head><link rel="manifest" href="manifest.webmanifest"></head><body>PWA</body></html>',
    'manifest.webmanifest': JSON.stringify({ name: 'BANPAN PWA', short_name: 'BANPAN', start_url: '/', display: 'standalone' }),
    'sw.js': 'self.addEventListener("fetch", () => {})',
  }
  const merged = { ...base, ...overrides }
  const entries: Record<string, string | Buffer> = {}
  for (const [key, value] of Object.entries(merged)) if (value !== null) entries[key] = value
  return buildZip(entries)
}

function fakePe(kind: 'exe' | 'dll') {
  const buffer = Buffer.alloc(0x80)
  buffer[0] = 0x4d
  buffer[1] = 0x5a
  buffer.writeUInt32LE(0x40, 0x3c)
  buffer.writeUInt32LE(0x00004550, 0x40)
  buffer.writeUInt16LE(kind === 'dll' ? 0x2000 : 0x0002, 0x40 + 22)
  return buffer
}

// ---------------------------------------------------------------------------
// Digital Signature System — real Ed25519 signing + verification
// ---------------------------------------------------------------------------

test('BANPAN central Ed25519 signature verifies, and tampering is detected', () => {
  const { privatePem, publicPem } = makeEd25519()
  const payload = buildBanpanPayload({
    signatureType: 'windows_authenticode',
    developerId: 'BANPAN-DEV-TEST0001',
    publisherName: 'Banpan Test Studio',
    packageSha256: sha256Hex('package-bytes'),
    developerKeyFingerprint: 'sha256:developer',
    developerSignature: 'developer-ed25519-signature',
    appName: 'Demo',
    appVersion: '1.0.0',
    issuedAt: new Date().toISOString(),
  })
  const signature = signBanpanPayload(payload, privatePem)
  assert.equal(signature.length, 86)
  assert.equal(verifyBanpanPayload(payload, signature, publicPem), true)

  const tampered = { ...payload, packageSha256: sha256Hex('different-bytes') }
  assert.equal(verifyBanpanPayload(tampered, signature, publicPem), false)

  const stranger = makeEd25519()
  assert.equal(verifyBanpanPayload(payload, signature, stranger.publicPem), false)
})

test('developer Ed25519 signature over SHA-256 digest is cryptographically valid', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519')
  const digest = createHash('sha256').update('developer-package').digest()
  const signature = cryptoSign(null, digest, privateKey)
  assert.equal(signature.length, 64)
  assert.equal(cryptoVerify(null, digest, publicKey, signature), true)
  const altered = createHash('sha256').update('tampered-package').digest()
  assert.equal(cryptoVerify(null, altered, publicKey, signature), false)
})

test('loadCentralSigner reads the central key from environment and derives key id', () => {
  const { privatePem, publicPem } = makeEd25519()
  const previousPrivate = process.env.BANPAN_SIGNING_PRIVATE_KEY
  const previousKeyId = process.env.BANPAN_SIGNING_KEY_ID
  try {
    process.env.BANPAN_SIGNING_PRIVATE_KEY = privatePem.replace(/\n/g, '\\n')
    delete process.env.BANPAN_SIGNING_KEY_ID
    const signer = loadCentralSigner()
    assert.ok(signer)
    assert.equal(signer.publicKeyPem.trim(), publicPem.trim())
    assert.match(signer.keyId, /^banpan-[a-f0-9]{16}$/)
    assert.equal(createPrivateKey(signer.privateKeyPem).asymmetricKeyType, 'ed25519')
  } finally {
    if (previousPrivate === undefined) delete process.env.BANPAN_SIGNING_PRIVATE_KEY
    else process.env.BANPAN_SIGNING_PRIVATE_KEY = previousPrivate
    if (previousKeyId === undefined) delete process.env.BANPAN_SIGNING_KEY_ID
    else process.env.BANPAN_SIGNING_KEY_ID = previousKeyId
  }
})

test('developer fingerprint and publisher DN matching', () => {
  const { publicPem } = makeEd25519()
  assert.match(developerKeyFingerprint(publicPem), /^sha256:[a-f0-9]{64}$/)
  assert.equal(publisherMatches('CN=BANPAN Corporation', ['CN=BANPAN Corporation']), true)
  assert.equal(publisherMatches('cn=banpan  corporation', ['CN=BANPAN Corporation']), true)
  assert.equal(publisherMatches('CN=Evil Labs', ['CN=BANPAN Corporation']), false)
})

// ---------------------------------------------------------------------------
// File Security Analysis — real ZIP/MSIX/PWA/PE parsing
// ---------------------------------------------------------------------------

test('MSIX package passes deep forensics with matching publisher and reports EXE/DLL inventory', () => {
  const zip = msixZip()
  const report = analyzePackageBytes({ fileName: 'demo.msix', bytes: zip, expectedPublishers: ['CN=BANPAN Corporation'] })
  assert.equal(report.passed, true, report.failureReason ?? 'expected valid MSIX')
  assert.equal(report.detectedFileType, 'MSIX')
  assert.equal(report.sha256, sha256Hex(zip))
  assert.equal(report.manifest.publisher, 'CN=BANPAN Corporation')
  assert.equal(report.manifest.identityName, 'BANPAN.Demo')
  assert.equal(report.manifest.version, '1.2.3.0')
  assert.equal(report.manifest.existingSignature, true)
  assert.deepEqual(report.manifest.executables?.exe, ['Assets/app.exe'])
  assert.deepEqual(report.manifest.executables?.dll, ['Assets/helper.dll'])
  assert.ok(report.checks.some((check) => check.id === 'verification-marker' && check.passed))
  assert.ok(report.checks.some((check) => check.id === 'msix-publisher' && check.passed))
})

test('MSIX Publisher mismatch blocks the package and instructs repackaging', () => {
  const report = analyzePackageBytes({ fileName: 'demo.msix', bytes: msixZip(), expectedPublishers: ['CN=Evil Labs'] })
  assert.equal(report.passed, false)
  assert.match(report.failureReason ?? '', /Publisher/i)
  const publisherCheck = report.checks.find((check) => check.id === 'msix-publisher')
  assert.equal(publisherCheck?.passed, false)
})

test('MSIX with missing storego-verification.txt is rejected', () => {
  const report = analyzePackageBytes({ fileName: 'demo.msix', bytes: msixZip({ 'storego-verification.txt': null }), expectedPublishers: ['CN=BANPAN Corporation'] })
  assert.equal(report.passed, false)
  assert.equal(report.manifest.hasVerificationMarker, undefined)
  assert.ok(report.checks.some((check) => check.id === 'verification-marker' && !check.passed))
})

test('MSIX with wrong verification marker value is rejected', () => {
  const report = analyzePackageBytes({ fileName: 'demo.msix', bytes: msixZip({ 'storego-verification.txt': '000000' }), expectedPublishers: ['CN=BANPAN Corporation'] })
  assert.equal(report.passed, false)
  assert.equal(report.manifest.hasVerificationMarker, false)
})

test('PWA ZIP validates web manifest, service worker, marker and SHA-256', () => {
  const zip = pwaZip()
  const report = analyzePackageBytes({ fileName: 'app.zip', bytes: zip })
  assert.equal(report.passed, true, report.failureReason ?? 'expected valid PWA ZIP')
  assert.equal(report.detectedFileType, 'PWA ZIP')
  assert.equal(report.manifest.webManifest?.name, 'BANPAN PWA')
  assert.equal(report.sha256, sha256Hex(zip))
})

test('PWA ZIP without service worker or valid web manifest is rejected', () => {
  const noWorker = analyzePackageBytes({ fileName: 'app.zip', bytes: pwaZip({ 'sw.js': null }) })
  assert.equal(noWorker.passed, false)
  assert.ok(noWorker.checks.some((check) => check.id === 'pwa-service-worker' && !check.passed))
  const badManifest = analyzePackageBytes({ fileName: 'app.zip', bytes: pwaZip({ 'manifest.webmanifest': '{not-json' }) })
  assert.equal(badManifest.passed, false)
  assert.ok(badManifest.checks.some((check) => check.id === 'pwa-manifest' && !check.passed))
})

test('detectPeKind distinguishes EXE and DLL and ZIP bytes named as MSIX fail type match', () => {
  assert.equal(detectPeKind(fakePe('exe')), 'exe')
  assert.equal(detectPeKind(fakePe('dll')), 'dll')
  assert.equal(detectPeKind(Buffer.from('MZ-but-not-pe')), null)
  const report = analyzePackageBytes({ fileName: 'sneaky.msix', bytes: fakePe('exe') })
  assert.equal(report.passed, false)
  assert.equal(report.detectedFileType, 'PE EXE')
  assert.ok(report.checks.some((check) => check.id === 'file-type' && !check.passed))
})

// ---------------------------------------------------------------------------
// Windows Signing Service — real HMAC client against the real service process
// ---------------------------------------------------------------------------

async function waitForService(child: ReturnType<typeof spawn>, timeoutMs = 15000) {
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('signing service did not start in time')), timeoutMs)
    let buffer = ''
    const onData = (chunk: Buffer) => {
      buffer += chunk.toString()
      if (buffer.includes('listening')) {
        clearTimeout(timer)
        resolve()
      }
    }
    child.stdout?.on('data', onData)
    child.stderr?.on('data', onData)
    child.on('exit', (code) => {
      clearTimeout(timer)
      reject(new Error(`signing service exited early with code ${code}: ${buffer}`))
    })
  })
}

test('signing client authenticates with the real service process and fails closed without SignTool', async () => {
  const secret = 'test-signing-service-secret-0123456789abcdef'
  const port = 19000 + Math.floor(Math.random() * 1000)
  const artifactDir = mkdtempSync(path.join(tmpdir(), 'banpan-signing-test-'))
  const child = spawn(process.execPath, ['signing-service/server.mjs'], {
    cwd: path.resolve(import.meta.dirname, '..'),
    env: {
      ...process.env,
      SIGNING_SERVICE_SECRET: secret,
      SIGNING_SERVICE_KEY_ID: 'banpan-store-test',
      SIGNING_SERVICE_HOST: '127.0.0.1',
      SIGNING_SERVICE_PORT: String(port),
      SIGNING_PUBLIC_BASE_URL: `http://127.0.0.1:${port}`,
      SIGNING_ARTIFACT_DIR: artifactDir,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const previousUrl = process.env.WINDOWS_SIGNING_SERVICE_URL
  const previousSecret = process.env.WINDOWS_SIGNING_SERVICE_SECRET
  const previousKeyId = process.env.WINDOWS_SIGNING_SERVICE_KEY_ID
  try {
    await waitForService(child)
    process.env.WINDOWS_SIGNING_SERVICE_URL = `http://127.0.0.1:${port}`
    process.env.WINDOWS_SIGNING_SERVICE_SECRET = secret
    process.env.WINDOWS_SIGNING_SERVICE_KEY_ID = 'banpan-store-test'

    const health = await getSigningServiceHealth()
    assert.equal(health.service, 'banpan-windows-signing-service')
    assert.equal(health.signToolAvailable, false)
    assert.equal(health.status, 'degraded')

    const certificates = await listSigningServiceCertificates()
    assert.deepEqual(certificates, [])

    await assert.rejects(
      () => signWindowsArtifact({
        jobId: `job-${Date.now()}`,
        sourceUrl: 'https://example.com/demo.msix',
        fileName: 'demo.msix',
        fileType: 'msix',
        publisher: 'BANPAN Demo',
        sha256Before: sha256Hex('anything'),
      }),
      (error: unknown) => {
        assert.ok(error instanceof SigningServiceError)
        assert.equal(error.code, 'SIGNTOOL_MISSING')
        assert.equal(error.status, 503)
        return true
      },
    )

    // Wrong shared secret must be rejected by HMAC authentication.
    process.env.WINDOWS_SIGNING_SERVICE_SECRET = 'wrong-secret-value-0000000000000000'
    await assert.rejects(
      () => getSigningServiceHealth(),
      (error: unknown) => {
        assert.ok(error instanceof SigningServiceError)
        assert.equal(error.code, 'SERVICE_UNAUTHORIZED')
        return true
      },
    )
  } finally {
    child.kill()
    if (previousUrl === undefined) delete process.env.WINDOWS_SIGNING_SERVICE_URL
    else process.env.WINDOWS_SIGNING_SERVICE_URL = previousUrl
    if (previousSecret === undefined) delete process.env.WINDOWS_SIGNING_SERVICE_SECRET
    else process.env.WINDOWS_SIGNING_SERVICE_SECRET = previousSecret
    if (previousKeyId === undefined) delete process.env.WINDOWS_SIGNING_SERVICE_KEY_ID
    else process.env.WINDOWS_SIGNING_SERVICE_KEY_ID = previousKeyId
    rmSync(artifactDir, { recursive: true, force: true })
  }
})

test('signing client reports SERVICE_OFFLINE when the signing service is unreachable', async () => {
  const previousUrl = process.env.WINDOWS_SIGNING_SERVICE_URL
  const previousSecret = process.env.WINDOWS_SIGNING_SERVICE_SECRET
  const previousTimeout = process.env.WINDOWS_SIGNING_TIMEOUT_MS
  try {
    process.env.WINDOWS_SIGNING_SERVICE_URL = 'http://127.0.0.1:1'
    process.env.WINDOWS_SIGNING_SERVICE_SECRET = 'unreachable-secret-0123456789abcdef'
    process.env.WINDOWS_SIGNING_TIMEOUT_MS = '6000'
    await assert.rejects(
      () => getSigningServiceHealth(),
      (error: unknown) => {
        assert.ok(error instanceof SigningServiceError)
        assert.equal(error.code, 'SERVICE_OFFLINE')
        return true
      },
    )
  } finally {
    if (previousUrl === undefined) delete process.env.WINDOWS_SIGNING_SERVICE_URL
    else process.env.WINDOWS_SIGNING_SERVICE_URL = previousUrl
    if (previousSecret === undefined) delete process.env.WINDOWS_SIGNING_SERVICE_SECRET
    else process.env.WINDOWS_SIGNING_SERVICE_SECRET = previousSecret
    if (previousTimeout === undefined) delete process.env.WINDOWS_SIGNING_TIMEOUT_MS
    else process.env.WINDOWS_SIGNING_TIMEOUT_MS = previousTimeout
  }
})
