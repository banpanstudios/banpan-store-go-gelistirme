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
export type DeclaredFormat = 'MSIX' | 'PWA ZIP' | 'EXE' | 'DLL' | 'unknown'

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
  const declaredFormat: DeclaredFormat = extension === 'msix' ? 'MSIX' : extension === 'zip' ? 'PWA ZIP' : extension === 'exe' ? 'EXE' : extension === 'dll' ? 'DLL' : 'unknown'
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

  const hasAppxManifest = entries.has('appxmanifest.xml')
  const hasIndexHtml = entries.has('index.html') || [...entries.keys()].some((key) => key.endsWith('/index.html'))
  const webManifestKey = ['manifest.webmanifest', 'manifest.json'].find((key) => entries.has(key)) ?? [...entries.keys()].find((key) => key.endsWith('/manifest.webmanifest') || key.endsWith('/manifest.json'))
  const serviceWorkerKey = [...entries.keys()].find((key) => /(^|\/)(sw|service-worker)\.js$/.test(key))

  // storego-verification.txt marker is required at archive root for every package.
  const markerEntry = entries.get(VERIFICATION_MARKER_NAME)
  if (!markerEntry) {
    addCheck('verification-marker', 'storego-verification.txt doğrulaması', false, 'Paket kökünde storego-verification.txt bulunamadı.')
  } else {
    try {
      const markerBytes = readZipEntry(buffer, markerEntry, MARKER_MAX_BYTES)
      const markerValue = markerBytes.toString('utf8').trim()
      const markerValid = markerValue === VERIFICATION_MARKER_VALUE
      manifest.hasVerificationMarker = markerValid
      addCheck('verification-marker', 'storego-verification.txt doğrulaması', markerValid, markerValid ? 'Kök dizindeki doğrulama dosyası beklenen değerle eşleşiyor.' : 'storego-verification.txt içeriği beklenen değerle eşleşmiyor.')
    } catch (cause) {
      manifest.hasVerificationMarker = false
      addCheck('verification-marker', 'storego-verification.txt doğrulaması', false, cause instanceof Error ? cause.message : 'Doğrulama dosyası okunamadı.')
    }
  }

  const treatAsMsix = declaredFormat === 'MSIX' || (declaredFormat === 'unknown' && hasAppxManifest)
  if (treatAsMsix) {
    detectedFileType = hasAppxManifest ? 'MSIX' : 'ZIP'
    const manifestEntry = entries.get('appxmanifest.xml')
    let parsedManifest: { identityName: string; publisher: string; version?: string; architecture?: string; displayName?: string } | null = null
    if (!manifestEntry) {
      addCheck('msix-manifest', 'AppxManifest.xml analizi', false, 'MSIX paketi AppxManifest.xml içermiyor.')
    } else {
      try {
        const xml = readZipEntry(buffer, manifestEntry, MANIFEST_MAX_BYTES).toString('utf8')
        const parsed = parseAppxManifest(xml)
        if ('error' in parsed) {
          addCheck('msix-manifest', 'AppxManifest.xml analizi', false, parsed.error)
        } else {
          parsedManifest = parsed.value
          manifest.identityName = parsed.value.identityName
          manifest.publisher = parsed.value.publisher
          manifest.version = parsed.value.version
          manifest.architecture = parsed.value.architecture
          manifest.displayName = parsed.value.displayName
          addCheck('msix-manifest', 'AppxManifest.xml analizi', true, `Kimlik: ${parsed.value.identityName}${parsed.value.version ? ` · sürüm ${parsed.value.version}` : ''}${parsed.value.architecture ? ` · ${parsed.value.architecture}` : ''}`)
        }
      } catch (cause) {
        addCheck('msix-manifest', 'AppxManifest.xml analizi', false, cause instanceof Error ? cause.message : 'Manifest dosyası okunamadı.')
      }
    }

    const blockMapEntry = entries.get('appxblockmap.xml')
    if (!blockMapEntry) {
      addCheck('msix-blockmap', 'AppxBlockMap.xml doğrulaması', false, 'MSIX paketi AppxBlockMap.xml içermiyor.')
    } else {
      try {
        const blockMapText = readZipEntry(buffer, blockMapEntry, BLOCKMAP_MAX_BYTES).toString('utf8').replace(/^\uFEFF/, '')
        const valid = /<BlockMap\b/i.test(blockMapText)
        addCheck('msix-blockmap', 'AppxBlockMap.xml doğrulaması', valid, valid ? 'Blok haritası geçerli olarak ayrıştırıldı.' : 'AppxBlockMap.xml BlockMap kökü içermiyor.')
      } catch (cause) {
        addCheck('msix-blockmap', 'AppxBlockMap.xml doğrulaması', false, cause instanceof Error ? cause.message : 'Blok haritası okunamadı.')
      }
    }

    manifest.existingSignature = entries.has('appxsignature.p7x')

    const exe = [...entries.values()].map((entry) => entry.name).filter((name) => /\.exe$/i.test(name))
    const dll = [...entries.values()].map((entry) => entry.name).filter((name) => /\.dll$/i.test(name))
    manifest.executables = { exe, dll }
    addCheck('executable-scan', 'EXE / DLL dosya taraması', true, `${exe.length} EXE ve ${dll.length} DLL girdisi taranıp kaydedildi.`)

    if (parsedManifest) {
      const expected = expectedPublishers.filter((value) => value.trim().length > 0)
      if (expected.length === 0) {
        addCheck('msix-publisher', 'MSIX Publisher doğrulaması', true, `Manifest Publisher: ${parsedManifest.publisher}`)
      } else if (publisherMatches(parsedManifest.publisher, expected)) {
        addCheck('msix-publisher', 'MSIX Publisher doğrulaması', true, `Manifest Publisher beklenen yayıncı kimliğiyle eşleşiyor.`)
      } else {
        addCheck('msix-publisher', 'MSIX Publisher doğrulaması', false, `Manifest Publisher "${parsedManifest.publisher}" beklenen yayıncıyla eşleşmiyor. Paket doğru yayıncı bilgisiyle yeniden oluşturulup imzalanmalıdır.`)
      }
    } else {
      addCheck('msix-publisher', 'MSIX Publisher doğrulaması', false, 'Publisher doğrulaması için AppxManifest.xml Identity bilgisi gerekli.')
    }
  } else if (declaredFormat === 'PWA ZIP' || hasIndexHtml) {
    const looksPwa = hasIndexHtml && Boolean(webManifestKey) && Boolean(serviceWorkerKey)
    detectedFileType = looksPwa ? 'PWA ZIP' : 'ZIP'
    addCheck('pwa-index', 'PWA index.html kontrolü', hasIndexHtml, hasIndexHtml ? 'Giriş HTML dosyası bulundu.' : 'PWA ZIP paketi index.html içermiyor.')

    if (!webManifestKey) {
      addCheck('pwa-manifest', 'Web manifest kontrolü', false, 'manifest.webmanifest veya manifest.json bulunamadı.')
    } else {
      try {
        const manifestText = readZipEntry(buffer, entries.get(webManifestKey) as ZipEntry, WEB_MANIFEST_MAX_BYTES).toString('utf8')
        const parsed = parseWebManifest(manifestText)
        if ('error' in parsed) {
          addCheck('pwa-manifest', 'Web manifest kontrolü', false, parsed.error)
        } else {
          manifest.webManifest = parsed.value
          addCheck('pwa-manifest', 'Web manifest kontrolü', true, `Manifest adı: ${parsed.value.name || parsed.value.shortName}`)
        }
      } catch (cause) {
        addCheck('pwa-manifest', 'Web manifest kontrolü', false, cause instanceof Error ? cause.message : 'Web manifest okunamadı.')
      }
    }

    addCheck('pwa-service-worker', 'Service worker kontrolü', Boolean(serviceWorkerKey), serviceWorkerKey ? 'Service worker dosyası bulundu.' : 'Service worker (sw.js veya service-worker.js) bulunamadı.')
  } else {
    detectedFileType = 'ZIP'
  }

  return finish()
}
