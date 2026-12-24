import 'server-only'
import { createHash } from 'node:crypto'

const packageHostSuffix = '.public.blob.vercel-storage.com'
const maxHeaderBytes = 64 * 1024
const maxArchiveIndexBytes = 2 * 1024 * 1024
const maxPackageBytes = 250 * 1024 * 1024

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
  const files = new Set<string>()
  let parsedEntries = 0
  while (offset < directoryEnd) {
    if (offset + 46 > directoryEnd || view.getUint32(offset, true) !== 0x02014b50) throw new Error('ZIP arşivindeki dosya listesi geçersiz.')
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const nextOffset = offset + 46 + nameLength + extraLength + commentLength
    if (nextOffset > directoryEnd || nameLength === 0) throw new Error('ZIP arşivindeki dosya adı geçersiz.')
    const name = decoder.decode(tail.subarray(offset + 46, offset + 46 + nameLength)).replace(/\\/g, '/')
    if (name.startsWith('/') || name.split('/').includes('..') || name.includes('\u0000')) throw new Error('Pakette güvenli olmayan dosya yolu bulundu.')
    files.add(name.toLowerCase())
    parsedEntries += 1
    offset = nextOffset
  }
  if (parsedEntries !== entryCount) throw new Error('ZIP arşivindeki dosya sayısı tutarsız.')
  return files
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
  const entries = await readArchiveEntries(url)
  if (extension === 'msix') {
    if (!entries.has('appxmanifest.xml') || !entries.has('appxblockmap.xml') || !entries.has('appxsignature.p7x')) throw new Error('MSIX paketi AppxManifest.xml, AppxBlockMap.xml ve AppxSignature.p7x içermeli.')
    return { format: 'MSIX' as const, verified: true }
  }
  const hasIndex = entries.has('index.html') || [...entries].some((entry) => entry.endsWith('/index.html'))
  const hasManifest = entries.has('manifest.webmanifest') || entries.has('manifest.json') || [...entries].some((entry) => entry.endsWith('/manifest.webmanifest') || entry.endsWith('/manifest.json'))
  const hasServiceWorker = [...entries].some((entry) => /(^|\/)(sw|service-worker)\.js$/.test(entry))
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
