import { createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'
import { VERIFICATION_MARKER_NAME, VERIFICATION_MARKER_VALUE, publisherMatches } from './developer-identity'

export const MAX_PACKAGE_BYTES = 250 * 1024 * 1024
const MAX_ZIP_ENTRIES = 5000
const MAX_ZIP_INDEX_BYTES = 2 * 1024 * 1024
const MARKER_MAX_BYTES = 512
const MANIFEST_MAX_BYTES = 512 * 1024
const BLOCKMAP_MAX_BYTES = 64 * 1024
const WEB_MANIFEST_MAX_BYTES = 256 * 1024

export type SecurityCheck = { id: string; label: string; passed: boolean; detail: string }
export type DetectedFileType = 'MSIX' | 'PWA ZIP' | 'ZIP' | 'PE EXE' | 'PE DLL' | 'unknown'
export type DeclaredFormat = 'MSIX' | 'PWA ZIP' | 'ZIP' | 'EXE' | 'DLL' | 'unknown'

export type PackageManifestInfo = {
  identityName?: string
  publisher?: string
  version?: string
  architecture?: string
  displayName?: string
  existingSignature?: boolean
  hasVerificationMarker?: boolean
  webManifest?: { name?: string; shortName?: string; startUrl?: string; display?: string }
  executables?: { exe: string[]; dll: string[] }
}

export type PackageForensicsReport = {
  declaredFormat: DeclaredFormat
  detectedFileType: DetectedFileType
  fileSize: number
  sha256: string
  passed: boolean
  failureReason: string | null
  manifest: PackageManifestInfo
  checks: SecurityCheck[]
}

export type AnalyzePackageInput = {
  fileName: string
  bytes: Uint8Array
  expectedPublishers?: string[]
}

type ZipEntry = {
  name: string
  key: string
  flags: number
  method: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
}

function formatBytes(value: number) {
  if (value < 1024) return `${value} B`
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`
  return `${(value / (1024 * 1024)).toFixed(1)} MB`
}

function readZipDirectory(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (bytes.length < 22) throw new Error('ZIP arşivi çok kısa.')
  let endRecord = -1
  const searchStart = Math.max(0, bytes.length - 22 - 0xffff)
  for (let index = bytes.length - 22; index >= searchStart; index -= 1) {
    if (view.getUint32(index, true) === 0x06054b50) {
      endRecord = index
      break
    }
  }
  if (endRecord < 0) throw new Error('ZIP arşivinin son kaydı bulunamadı.')
  const diskNumber = view.getUint16(endRecord + 4, true)
  const directoryDisk = view.getUint16(endRecord + 6, true)
  const entriesOnDisk = view.getUint16(endRecord + 8, true)
  const entryCount = view.getUint16(endRecord + 10, true)
  const directorySize = view.getUint32(endRecord + 12, true)
  const directoryOffset = view.getUint32(endRecord + 16, true)
  if (diskNumber !== 0 || directoryDisk !== 0 || entriesOnDisk !== entryCount || entryCount === 0 || entryCount > MAX_ZIP_ENTRIES || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
    throw new Error('Çok diskli, boş veya desteklenmeyen ZIP64 paketleri kabul edilmez.')
  }
  if (directoryOffset + directorySize > endRecord || directorySize > MAX_ZIP_INDEX_BYTES) {
    throw new Error('Paket arşiv dizini boyut sınırını aşıyor veya tutarsız.')
  }
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const entries = new Map<string, ZipEntry>()
  const directoryEnd = directoryOffset + directorySize
  let offset = directoryOffset
  let parsed = 0
  while (offset < directoryEnd) {
    if (offset + 46 > directoryEnd || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP arşivindeki dosya listesi geçersiz.')
    const flags = view.getUint16(offset + 8, true)
    const method = view.getUint16(offset + 10, true)
    const compressedSize = view.getUint32(offset + 20, true)
    const uncompressedSize = view.getUint32(offset + 24, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const localHeaderOffset = view.getUint32(offset + 42, true)
    const nextOffset = offset + 46 + nameLength + extraLength + commentLength
    if (nextOffset > directoryEnd || nameLength === 0 || compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
      throw new Error('ZIP arşivindeki dosya metaverisi geçersiz veya ZIP64 biçiminde.')
    }
    let name: string
    try {
      name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength)).replace(/\\/g, '/')
    } catch {
      throw new Error('ZIP arşivindeki dosya adı UTF-8 değil.')
    }
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\u0000')) throw new Error('Pakette güvenli olmayan dosya yolu bulundu.')
    const key = name.toLowerCase()
    if (entries.has(key)) throw new Error('ZIP arşivinde yinelenen dosya adı bulundu.')
    entries.set(key, { name, key, flags, method, compressedSize, uncompressedSize, localHeaderOffset })
    parsed += 1
    offset = nextOffset
  }
  if (parsed !== entryCount) throw new Error('ZIP arşivindeki dosya sayısı tutarsız.')
  return { entries, directoryOffset }
}

function readZipEntry(bytes: Uint8Array, entry: ZipEntry, maxBytes: number) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (entry.flags & 1) throw new Error('Şifreli arşiv girdileri desteklenmez.')
  if (entry.uncompressedSize > maxBytes) throw new Error('Arşiv girdisi izin verilen boyutu aşıyor.')
  const offset = entry.localHeaderOffset
  if (offset + 30 > bytes.length || view.getUint32(offset, true) !== 0x04034b50) throw new Error('Yerel dosya başlığı geçersiz.')
  const localFlags = view.getUint16(offset + 6, true)
  const localMethod = view.getUint16(offset + 8, true)
  if ((localFlags & 1) !== 0 || localMethod !== entry.method) throw new Error('Yerel dosya başlığı dizinle uyuşmuyor.')
  const nameLength = view.getUint16(offset + 26, true)
  const extraLength = view.getUint16(offset + 28, true)
  const dataStart = offset + 30 + nameLength + extraLength
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > bytes.length) throw new Error('Arşiv girdisi dosya sınırının dışına taşıyor.')
  const compressed = Buffer.from(bytes.subarray(dataStart, dataEnd))
  if (entry.method === 0) {
    if (entry.compressedSize !== entry.uncompressedSize) throw new Error('Sıkıştırılmamış girdi boyutu tutarsız.')
    return compressed
  }
  if (entry.method === 8) {
    try {
      return inflateRawSync(compressed, { maxOutputLength: maxBytes })
    } catch {
      throw new Error('Arşiv girdisi açılamadı.')
    }
  }
  throw new Error('Desteklenmeyen sıkıştırma yöntemi.')
}

export function detectPeKind(bytes: Uint8Array): 'exe' | 'dll' | null {
  if (bytes.length < 0x40) return null
  if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const peOffset = view.getUint32(0x3c, true)
  if (peOffset + 24 > bytes.length) return null
  if (view.getUint32(peOffset, true) !== 0x00004550) return null
  const characteristics = view.getUint16(peOffset + 22, true)
  return characteristics & 0x2000 ? 'dll' : 'exe'
}

function decodeXmlEntities(value: string) {
  return value.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
}

function extractTagAttributes(tag: string) {
  const attributes: Record<string, string> = {}
  const pattern = /([A-Za-z_][\w:.-]*)\s*=\s*"([^"]*)"/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(tag))) attributes[match[1]] = decodeXmlEntities(match[2])
  return attributes
}

function parseAppxManifest(xml: string): { error: string } | { value: { identityName: string; publisher: string; version?: string; architecture?: string; displayName?: string } } {
  const cleaned = xml.replace(/^\uFEFF/, '').trim()
  const identityTag = /<Identity\b[^>]*>/i.exec(cleaned)
  if (!identityTag) return { error: 'AppxManifest.xml içinde Identity öğesi bulunamadı.' }
  const attributes = extractTagAttributes(identityTag[0])
  const identityName = attributes.Name?.trim() ?? ''
  const publisher = attributes.Publisher?.trim() ?? ''
  const version = attributes.Version?.trim() ?? ''
  const architecture = attributes.ProcessorArchitecture?.trim() ?? ''
  if (!identityName || !publisher) return { error: 'MSIX Identity Name veya Publisher eksik.' }
  if (version && !/^\d+\.\d+\.\d+\.\d+$/.test(version)) return { error: `MSIX sürüm biçimi geçersiz: ${version}` }
  const displayName = /<DisplayName>([^<]*)<\/DisplayName>/i.exec(cleaned)
  return {
    value: {
      identityName,
      publisher,
      version: version || undefined,
      architecture: architecture || undefined,
      displayName: displayName ? decodeXmlEntities(displayName[1].trim()) : undefined,
    },
  }
}

function parseWebManifest(text: string): { error: string } | { value: { name?: string; shortName?: string; startUrl?: string; display?: string } } {
  const cleaned = text.replace(/^\uFEFF/, '').trim()
  let parsed: unknown
  try {
    parsed = JSON.parse(cleaned)
  } catch {
    return { error: 'Web manifest geçerli JSON değil.' }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { error: 'Web manifest bir nesne olmalı.' }
  const record = parsed as Record<string, unknown>
  const name = typeof record.name === 'string' ? record.name.trim() : ''
  const shortName = typeof record.short_name === 'string' ? record.short_name.trim() : ''
  if (!name && !shortName) return { error: 'Web manifest name veya short_name alanı içermeli.' }
  return {
    value: {
      name: name || undefined,
      shortName: shortName || undefined,
      startUrl: typeof record.start_url === 'string' ? record.start_url : undefined,
      display: typeof record.display === 'string' ? record.display : undefined,
    },
  }
}

export function analyzePackageBytes({ fileName, bytes, expectedPublishers = [] }: AnalyzePackageInput): PackageForensicsReport {
  const buffer = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const extension = fileName.toLowerCase().split('.').pop() ?? ''
  const declaredFormat: DeclaredFormat = extension === 'msix' ? 'MSIX' : extension === 'zip' ? 'ZIP' : extension === 'exe' ? 'EXE' : extension === 'dll' ? 'DLL' : 'unknown'
  const sha256 = createHash('sha256').update(buffer).digest('hex')
  const checks: SecurityCheck[] = []
  const manifest: PackageManifestInfo = {}
  let detectedFileType: DetectedFileType = 'unknown'

  function addCheck(id: string, label: string, passed: boolean, detail: string) {
    checks.push({ id, label, passed, detail })
  }

  function finish(): PackageForensicsReport {
    const failed = checks.find((check) => !check.passed)
    return {
      declaredFormat,
      detectedFileType,
      fileSize: buffer.length,
      sha256,
      passed: !failed && checks.length > 0,
      failureReason: failed?.detail ?? null,
      manifest,
      checks,
    }
  }

  if (buffer.length > MAX_PACKAGE_BYTES) {
    addCheck('size', 'Dosya boyutu sınırı', false, `Dosya 250 MB sınırını aşıyor (${formatBytes(buffer.length)}).`)
    return finish()
  }
  addCheck('size', 'Dosya boyutu sınırı', buffer.length > 0, buffer.length > 0 ? `${formatBytes(buffer.length)} · en fazla 250 MB` : 'Dosya boş.')

  const peKind = detectPeKind(buffer)
  if (declaredFormat === 'EXE' || declaredFormat === 'DLL') {
    detectedFileType = peKind ? (peKind === 'dll' ? 'PE DLL' : 'PE EXE') : 'unknown'
    addCheck('pe-header', 'PE başlığı ve dosya türü', Boolean(peKind), peKind ? `Geçerli ${peKind === 'dll' ? 'DLL' : 'EXE'} PE başlığı doğrulandı.` : 'Dosya geçerli bir PE başlığı taşımıyor.')
    return finish()
  }
  if (peKind) {
    detectedFileType = peKind === 'dll' ? 'PE DLL' : 'PE EXE'
    addCheck('file-type', 'Dosya türü eşleşmesi', false, `Dosya içeriği ${peKind.toUpperCase()} PE başlığı taşıyor ancak ${fileName} adıyla yüklenmiş.`)
    return finish()
  }

  let entries: Map<string, ZipEntry> | null = null
  try {
    entries = readZipDirectory(buffer).entries
    addCheck('zip-structure', 'ZIP arşiv yapısı', true, `${entries.size} dosya girişi doğrulandı.`)
  } catch (cause) {
    addCheck('zip-structure', 'ZIP arşiv yapısı', false, cause instanceof Error ? cause.message : 'ZIP arşivi ayrıştırılamadı.')
    return finish()
  }

  const markerNames = ['banpan-meta-verifier.txt', VERIFICATION_MARKER_NAME]
  const markerEntry = markerNames.map((name) => entries.get(name)).find(Boolean)
  if (!markerEntry) {
    addCheck('verification-marker', 'BANPAN TXT Meta Verifier', false, 'Paket kökünde banpan-meta-verifier.txt bulunamadı.')
  } else {
    try {
      const markerBytes = readZipEntry(buffer, markerEntry, MARKER_MAX_BYTES)
      const markerValue = markerBytes.toString('utf8').trim()
      const markerValid = markerValue === VERIFICATION_MARKER_VALUE
      manifest.hasVerificationMarker = markerValid
      addCheck('verification-marker', 'BANPAN TXT Meta Verifier', markerValid, markerValid ? 'Kök dizindeki doğrulama dosyası beklenen değerle eşleşiyor.' : 'banpan-meta-verifier.txt içeriği beklenen değerle eşleşmiyor.')
    } catch (cause) {
      manifest.hasVerificationMarker = false
      addCheck('verification-marker', 'BANPAN TXT Meta Verifier', false, cause instanceof Error ? cause.message : 'Doğrulama dosyası okunamadı.')
    }
  }

  if (declaredFormat === 'MSIX') {
    detectedFileType = 'MSIX'
    const appxManifestEntry = entries.get('appxmanifest.xml')
    let appxManifest: ReturnType<typeof parseAppxManifest> | null = null
    if (appxManifestEntry) {
      try {
        appxManifest = parseAppxManifest(readZipEntry(buffer, appxManifestEntry, MANIFEST_MAX_BYTES).toString('utf8'))
      } catch (cause) {
        appxManifest = { error: cause instanceof Error ? cause.message : 'AppxManifest.xml okunamadı.' }
      }
    }
    if (appxManifest && 'value' in appxManifest) {
      Object.assign(manifest, appxManifest.value)
      addCheck('msix-manifest', 'MSIX AppxManifest', true, 'AppxManifest.xml içindeki Identity ve sürüm bilgileri doğrulandı.')
    } else {
      addCheck('msix-manifest', 'MSIX AppxManifest', false, appxManifest && 'error' in appxManifest ? appxManifest.error : 'AppxManifest.xml pakette bulunamadı.')
    }

    const blockMapEntry = entries.get('appxblockmap.xml')
    let blockMapValid = false
    if (blockMapEntry) {
      try {
        blockMapValid = /<BlockMap\b/i.test(readZipEntry(buffer, blockMapEntry, BLOCKMAP_MAX_BYTES).toString('utf8'))
      } catch {
        blockMapValid = false
      }
    }
    addCheck('msix-blockmap', 'MSIX block map', blockMapValid, blockMapValid ? 'AppxBlockMap.xml bulundu ve okundu.' : 'AppxBlockMap.xml eksik veya geçersiz.')

    const signatureEntry = entries.get('appxsignature.p7x')
    let signaturePresent = false
    if (signatureEntry) {
      try {
        signaturePresent = readZipEntry(buffer, signatureEntry, BLOCKMAP_MAX_BYTES).byteLength > 0
      } catch {
        signaturePresent = false
      }
    }
    manifest.existingSignature = signaturePresent
    addCheck('msix-signature', 'MSIX imza girdisi', signaturePresent, signaturePresent ? 'AppxSignature.p7x pakette mevcut.' : 'AppxSignature.p7x pakette bulunamadı veya okunamadı.')

    const publisher = appxManifest && 'value' in appxManifest ? appxManifest.value.publisher : ''
    const publisherValid = Boolean(publisher) && (expectedPublishers.length === 0 || publisherMatches(publisher, expectedPublishers))
    addCheck('msix-publisher', 'MSIX yayıncı doğrulaması', publisherValid, publisherValid ? `MSIX yayıncısı ${publisher} izin verilen yayıncıyla eşleşiyor.` : `MSIX Publisher (yayıncı) ${publisher || 'belirtilmemiş'} izin verilen yayıncılarla eşleşmiyor.`)
  } else {
    detectedFileType = 'ZIP'
    const pwaCandidate = entries.has('index.html') || entries.has('manifest.webmanifest') || entries.has('sw.js') || entries.has('service-worker.js')
    if (pwaCandidate) {
      detectedFileType = 'PWA ZIP'
      const indexEntry = entries.get('index.html')
      let indexValid = false
      if (indexEntry) {
        try {
          indexValid = readZipEntry(buffer, indexEntry, WEB_MANIFEST_MAX_BYTES).toString('utf8').trim().length > 0
        } catch {
          indexValid = false
        }
      }
      addCheck('pwa-index', 'PWA başlangıç sayfası', indexValid, indexValid ? 'index.html pakette mevcut ve okunabilir.' : 'PWA paketi için index.html eksik veya okunamıyor.')

      const manifestEntry = entries.get('manifest.webmanifest')
      let webManifestError = 'manifest.webmanifest pakette bulunamadı.'
      let webManifestValid = false
      if (manifestEntry) {
        try {
          const parsedManifest = parseWebManifest(readZipEntry(buffer, manifestEntry, WEB_MANIFEST_MAX_BYTES).toString('utf8'))
          if ('value' in parsedManifest) {
            manifest.webManifest = parsedManifest.value
            webManifestValid = true
          } else {
            webManifestError = parsedManifest.error
          }
        } catch (cause) {
          webManifestError = cause instanceof Error ? cause.message : 'Web manifest okunamadı.'
        }
      }
      addCheck('pwa-manifest', 'Web app manifest', webManifestValid, webManifestValid ? 'Web manifest adı doğrulandı.' : webManifestError)

      const workerEntry = entries.get('sw.js') ?? entries.get('service-worker.js')
      let workerValid = false
      if (workerEntry) {
        try {
          workerValid = readZipEntry(buffer, workerEntry, MANIFEST_MAX_BYTES).toString('utf8').trim().length > 0
        } catch {
          workerValid = false
        }
      }
      addCheck('pwa-service-worker', 'Service worker', workerValid, workerValid ? 'Service worker pakette mevcut ve okunabilir.' : 'PWA paketi için sw.js veya service-worker.js eksik ya da okunamıyor.')
    }
  }

  const exe = [...entries.values()].map((entry) => entry.name).filter((name) => /\.exe$/i.test(name))
  const dll = [...entries.values()].map((entry) => entry.name).filter((name) => /\.dll$/i.test(name))
  manifest.executables = { exe, dll }
  addCheck('executable-scan', 'EXE / DLL dosya taraması', true, `${exe.length} EXE ve ${dll.length} DLL girdisi taranıp kaydedildi.`)

  return finish()
}
