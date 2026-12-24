import 'server-only'
import { createHash } from 'node:crypto'
import { inflateRawSync } from 'node:zlib'

const packageHostSuffix = '.public.blob.vercel-storage.com'
const maxHeaderBytes = 64 * 1024
const maxArchiveIndexBytes = 2 * 1024 * 1024
const maxPackageBytes = 250 * 1024 * 1024
const requiredMarkerName = 'storego-verification.txt'
const requiredMarkerValue = '175069'
const maxMarkerCompressedBytes = 4096
const maxMarkerContentBytes = 512
const markerErrorMessage = 'Paket doğrulama dosyası eksik veya geçersiz. Kök dizine storego-verification.txt ekle ve içinde yalnızca 175069 değerini bulundur.'

type ArchiveEntry = {
  name: string
  flags: number
  compressionMethod: number
  compressedSize: number
  uncompressedSize: number
  localHeaderOffset: number
}

function isAllowedPackageUrl(url: URL) {
  return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.search && !url.hash && url.hostname.endsWith(packageHostSuffix) && (url.pathname.startsWith('/packages/') || url.pathname.startsWith('/store-updates/'))
}

async function readLimitedBody(response: Response, limit: number) {
  if (!response.body) throw new Error('Paket başlığı okunamadı. Dosyayı yeniden yükle.')
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    while (total < limit) {
      const { done, value } = await reader.read()
      if (done) break
      const chunk = value.subarray(0, limit - total)
      chunks.push(chunk)
      total += chunk.length
      if (chunk.length < value.length) {
        await reader.cancel()
        break
      }
    }
  } finally {
    reader.releaseLock()
  }
  const output = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    output.set(chunk, offset)
    offset += chunk.length
  }
  return output
}

async function readHeader(url: URL) {
  const response = await fetch(url, { headers: { Range: `bytes=0-${maxHeaderBytes - 1}` }, redirect: 'error', cache: 'no-store' })
  if (!response.ok || !response.body) {
    await response.body?.cancel()
    throw new Error('Paket başlığı okunamadı. Dosyayı yeniden yükle.')
  }
  return readLimitedBody(response, maxHeaderBytes)
}

async function readRange(url: URL, start: number, length: number, maxLength: number) {
  if (!Number.isSafeInteger(start) || start < 0 || !Number.isSafeInteger(length) || length < 1 || length > maxLength) {
    throw new Error('Paket içeriği için istenen aralık geçersiz.')
  }
  const end = start + length - 1
  if (!Number.isSafeInteger(end)) throw new Error('Paket içeriği için istenen aralık geçersiz.')
  const response = await fetch(url, { headers: { Range: `bytes=${start}-${end}` }, redirect: 'error', cache: 'no-store' })
  if (response.status !== 206 || !response.body) {
    await response.body?.cancel()
    throw new Error('Paket dosya aralığı güvenli biçimde okunamadı.')
  }
  const rangeMatch = /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(response.headers.get('content-range') ?? '')
  if (!rangeMatch || Number(rangeMatch[1]) !== start || Number(rangeMatch[2]) !== end) {
    await response.body.cancel()
    throw new Error('Paket dosya aralığı doğrulanamadı.')
  }
  const bytes = await readLimitedBody(response, length)
  if (bytes.length !== length) throw new Error('Paket dosyası beklenenden kısa.')
  return bytes
}

async function readArchiveEntries(url: URL) {
  const response = await fetch(url, { headers: { Range: `bytes=-${maxArchiveIndexBytes}` }, redirect: 'error', cache: 'no-store' })
  if (response.status !== 206 || !response.body) {
    await response.body?.cancel()
    throw new Error('Paket arşiv dizini güvenli biçimde okunamadı.')
  }
  const contentRange = response.headers.get('content-range')
  const rangeMatch = contentRange && /^bytes (\d+)-(\d+)\/(\d+)$/i.exec(contentRange)
  if (!rangeMatch) throw new Error('Paket arşiv aralığı doğrulanamadı.')
  const rangeStart = Number(rangeMatch[1])
  const tail = await readLimitedBody(response, maxArchiveIndexBytes)
  const view = new DataView(tail.buffer, tail.byteOffset, tail.byteLength)
  let endRecord = -1
  const searchStart = Math.max(0, tail.length - 65_557)
  for (let index = tail.length - 22; index >= searchStart; index -= 1) {
    if (view.getUint32(index, true) === 0x06054b50) {
      endRecord = index
      break
    }
  }
  if (endRecord < 0 || endRecord + 22 > tail.length) throw new Error('ZIP arşivinin son kaydı bulunamadı.')
  const diskNumber = view.getUint16(endRecord + 4, true)
  const directoryDisk = view.getUint16(endRecord + 6, true)
  const entriesOnDisk = view.getUint16(endRecord + 8, true)
  const entryCount = view.getUint16(endRecord + 10, true)
  const directorySize = view.getUint32(endRecord + 12, true)
  const directoryOffset = view.getUint32(endRecord + 16, true)
  if (diskNumber !== 0 || directoryDisk !== 0 || entriesOnDisk !== entryCount || entryCount > 5000 || entryCount === 0 || directorySize === 0xffffffff || directoryOffset === 0xffffffff) {
    throw new Error('Çok diskli, boş veya desteklenmeyen ZIP64 paketleri kabul edilmez.')
  }
  const absoluteEndRecord = rangeStart + endRecord
  const absoluteDirectoryEnd = directoryOffset + directorySize
  if (directoryOffset < rangeStart || absoluteDirectoryEnd > absoluteEndRecord || directorySize > maxArchiveIndexBytes) {
    throw new Error('Paket arşiv dizini boyut sınırını aşıyor veya tutarsız.')
  }
  let offset = directoryOffset - rangeStart
  const directoryEnd = offset + directorySize
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const entries = new Map<string, ArchiveEntry>()
  let parsedEntries = 0
  while (offset < directoryEnd) {
    if (offset + 46 > directoryEnd || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP arşivindeki dosya listesi geçersiz.')
    const flags = view.getUint16(offset + 8, true)
    const compressionMethod = view.getUint16(offset + 10, true)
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
    const name = decoder.decode(tail.subarray(offset + 46, offset + 46 + nameLength)).replace(/\\/g, '/')
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\u0000')) throw new Error('Pakette güvenli olmayan dosya yolu bulundu.')
    const key = name.toLowerCase()
    if (entries.has(key)) throw new Error('ZIP arşivinde yinelenen dosya adı bulundu.')
    entries.set(key, { name, flags, compressionMethod, compressedSize, uncompressedSize, localHeaderOffset })
    parsedEntries += 1
    offset = nextOffset
  }
  if (parsedEntries !== entryCount) throw new Error('ZIP arşivindeki dosya sayısı tutarsız.')
  return { entries, directoryOffset }
}

async function verifyRequiredMarker(url: URL, entry: ArchiveEntry | undefined, directoryOffset: number) {
  if (!entry) throw new Error(markerErrorMessage)
  try {
    if ((entry.flags & 1) !== 0 || entry.uncompressedSize < 1 || entry.uncompressedSize > maxMarkerContentBytes || entry.compressedSize < 1 || entry.compressedSize > maxMarkerCompressedBytes || entry.localHeaderOffset >= directoryOffset) {
      throw new Error(markerErrorMessage)
    }
    const localHeader = await readRange(url, entry.localHeaderOffset, 30, 30)
    const headerView = new DataView(localHeader.buffer, localHeader.byteOffset, localHeader.byteLength)
    if (headerView.getUint32(0, true) !== 0x04034b50 || (headerView.getUint16(6, true) & 1) !== 0 || headerView.getUint16(8, true) !== entry.compressionMethod) {
      throw new Error(markerErrorMessage)
    }
    const localNameLength = headerView.getUint16(26, true)
    const localExtraLength = headerView.getUint16(28, true)
    if (localNameLength === 0 || localNameLength > 512) throw new Error(markerErrorMessage)
    const localNameBytes = await readRange(url, entry.localHeaderOffset + 30, localNameLength, 512)
    const localName = new TextDecoder('utf-8', { fatal: true }).decode(localNameBytes).replace(/\\/g, '/')
    if (localName.toLowerCase() !== entry.name.toLowerCase()) throw new Error(markerErrorMessage)
    const dataOffset = entry.localHeaderOffset + 30 + localNameLength + localExtraLength
    if (!Number.isSafeInteger(dataOffset) || dataOffset + entry.compressedSize > directoryOffset) throw new Error(markerErrorMessage)
    const compressedBytes = await readRange(url, dataOffset, entry.compressedSize, maxMarkerCompressedBytes)
    let content: Buffer
    if (entry.compressionMethod === 0) {
      if (entry.compressedSize !== entry.uncompressedSize) throw new Error(markerErrorMessage)
      content = Buffer.from(compressedBytes)
    } else if (entry.compressionMethod === 8) {
      content = inflateRawSync(Buffer.from(compressedBytes), { maxOutputLength: maxMarkerContentBytes })
    } else {
      throw new Error(markerErrorMessage)
    }
    if (content.byteLength !== entry.uncompressedSize) throw new Error(markerErrorMessage)
    const value = new TextDecoder('utf-8', { fatal: true }).decode(content).trim()
    if (value !== requiredMarkerValue) throw new Error(markerErrorMessage)
  } catch {
    throw new Error(markerErrorMessage)
  }
}

export async function verifyPackageArtifact(value: string, fileName: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('Paket adresi geçersiz.')
  }
  if (!isAllowedPackageUrl(url)) throw new Error('Paket adresi güvenli mağaza depolamasına ait değil.')
  const extension = fileName.toLowerCase().split('.').pop()
  if (!extension || !['msix', 'zip'].includes(extension)) throw new Error('Yalnızca MSIX veya PWA ZIP paketleri kabul edilir.')
  const header = await readHeader(url)
  const isZipArchive = header[0] === 0x50 && header[1] === 0x4b && ((header[2] === 0x03 && header[3] === 0x04) || (header[2] === 0x05 && header[3] === 0x06) || (header[2] === 0x07 && header[3] === 0x08))
  if (!isZipArchive) throw new Error('Paket ZIP imzasını taşımıyor.')
  const { entries, directoryOffset } = await readArchiveEntries(url)
  await verifyRequiredMarker(url, entries.get(requiredMarkerName), directoryOffset)
  const entryNames = [...entries.keys()]
  if (extension === 'msix') {
    if (!entries.has('appxmanifest.xml') || !entries.has('appxblockmap.xml') || !entries.has('appxsignature.p7x')) throw new Error('MSIX paketi AppxManifest.xml, AppxBlockMap.xml ve AppxSignature.p7x içermeli.')
    return { format: 'MSIX' as const, verified: true }
  }
  const hasIndex = entries.has('index.html') || entryNames.some((entry) => entry.endsWith('/index.html'))
  const hasManifest = entries.has('manifest.webmanifest') || entries.has('manifest.json') || entryNames.some((entry) => entry.endsWith('/manifest.webmanifest') || entry.endsWith('/manifest.json'))
  const hasServiceWorker = entryNames.some((entry) => /(^|\/)(sw|service-worker)\.js$/.test(entry))
  if (!hasIndex || !hasManifest || !hasServiceWorker) throw new Error('PWA ZIP paketi index.html, web manifest ve service worker içermeli.')
  return { format: 'PWA ZIP' as const, verified: true }
}

export async function calculatePackageSha256(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('Paket adresi geçersiz.')
  }
  if (!isAllowedPackageUrl(url)) throw new Error('Paket adresi güvenli mağaza depolamasına ait değil.')
  const response = await fetch(url, { redirect: 'error', cache: 'no-store' })
  if (!response.ok || !response.body) throw new Error('Paket içeriği indirilemedi.')
  const length = Number(response.headers.get('content-length') ?? 0)
  if (length > maxPackageBytes) {
    await response.body.cancel()
    throw new Error('Paket boyutu 250 MB sınırını aşıyor.')
  }
  const hash = createHash('sha256')
  const reader = response.body.getReader()
  let size = 0
  try {
    while (true) {
      const { done, value: chunk } = await reader.read()
      if (done) break
      size += chunk.byteLength
      if (size > maxPackageBytes) {
        await reader.cancel()
        throw new Error('Paket boyutu 250 MB sınırını aşıyor.')
      }
      hash.update(Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength))
    }
  } finally {
    reader.releaseLock()
  }
  return hash.digest('hex')
}
