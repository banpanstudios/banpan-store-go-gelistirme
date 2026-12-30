import 'server-only'
import { del, get, issueSignedToken, presignUrl, put } from '@vercel/blob'

const publicHostSuffix = '.public.blob.vercel-storage.com'
const privateHostSuffix = '.private.blob.vercel-storage.com'
const allowedPathPrefixes = ['/packages/', '/store-updates/']
const signedReadLifetimeMs = 10 * 60 * 1000

export type PackageBlob = {
  url: URL
  pathname: string
  access: 'public' | 'private'
  storeId?: string
}

function getPrivateStoreId() {
  const storeId = process.env.BLOB_STORE_ID?.trim()
  if (!storeId) throw new Error('Private paket deposu yapılandırılmadı.')
  return storeId
}

function normalizedStoreId(storeId: string) {
  return storeId.replace(/^store_/i, '').toLowerCase()
}

export function getPackageBlob(value: string): PackageBlob | null {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' || url.port || url.username || url.password || url.search || url.hash || !allowedPathPrefixes.some((prefix) => url.pathname.startsWith(prefix))) return null

  if (url.hostname.endsWith(publicHostSuffix)) return { url, pathname: url.pathname.slice(1), access: 'public' }

  const storeId = process.env.BLOB_STORE_ID?.trim()
  if (storeId && url.hostname === `${normalizedStoreId(storeId)}${privateHostSuffix}`) {
    return { url, pathname: url.pathname.slice(1), access: 'private', storeId }
  }
  return null
}

export function isPrivatePackageBlob(value: string, pathPrefix?: string) {
  const blob = getPackageBlob(value)
  return Boolean(blob?.access === 'private' && (!pathPrefix || blob.url.pathname.startsWith(pathPrefix)))
}

export async function readPackageBlob(value: string, headers?: HeadersInit) {
  const blob = getPackageBlob(value)
  if (!blob) throw new Error('Paket dosyası güvenli Blob deposunda değil.')

  if (blob.access === 'private') {
    const result = await get(blob.url.toString(), {
      access: 'private',
      storeId: blob.storeId,
      useCache: false,
      headers: Object.fromEntries(new Headers(headers).entries()),
    })
    if (!result?.stream) return new Response(null, { status: 404 })
    const status = result.headers.has('content-range') ? 206 : 200
    return new Response(result.stream, { status, headers: Object.fromEntries(result.headers.entries()) })
  }

  return fetch(blob.url, { headers, cache: 'no-store', redirect: 'error' })
}

export async function preparePublicPackage(value: string) {
  const source = getPackageBlob(value)
  if (!source) throw new Error('Paket dosyası güvenli Blob deposunda değil.')
  if (source.access === 'public') return { url: source.url.toString(), privateSource: null as string | null }

  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) throw new Error('Public mağaza deposu yapılandırılmadı.')
  const response = await readPackageBlob(source.url.toString())
  if (!response.ok || !response.body) throw new Error('Private paket yayına hazırlanamıyor.')
  const uploaded = await put(source.pathname, response.body, {
    access: 'public',
    token,
    addRandomSuffix: false,
    allowOverwrite: true,
    multipart: true,
    contentType: response.headers.get('content-type') || 'application/octet-stream',
  })
  return { url: uploaded.url, privateSource: source.url.toString() }
}

export async function preparePrivatePackage(value: string) {
  const source = getPackageBlob(value)
  if (!source) throw new Error('Paket dosyası güvenli Blob deposunda değil.')
  if (source.access === 'private') return { url: source.url.toString(), publicSource: null as string | null }

  const response = await readPackageBlob(source.url.toString())
  if (!response.ok || !response.body) throw new Error('Public paket private depoya aktarılamıyor.')
  const uploaded = await put(source.pathname, response.body, {
    access: 'private',
    storeId: getPrivateStoreId(),
    addRandomSuffix: false,
    allowOverwrite: true,
    multipart: true,
    contentType: response.headers.get('content-type') || 'application/octet-stream',
  })
  return { url: uploaded.url, publicSource: source.url.toString() }
}

export async function deletePackageBlob(value: string) {
  const blob = getPackageBlob(value)
  if (!blob) throw new Error('Paket dosyası güvenli Blob deposunda değil.')
  if (blob.access === 'private') {
    await del(blob.url.toString(), { storeId: blob.storeId })
    return
  }
  const token = process.env.BLOB_READ_WRITE_TOKEN
  if (!token) throw new Error('Public mağaza deposu yapılandırılmadı.')
  await del(blob.url.toString(), { token })
}

export async function createPrivatePackageUploadToken(input: { pathname: string; allowedContentTypes: string[]; maximumSizeInBytes: number }) {
  const validUntil = Date.now() + 60 * 60 * 1000
  return issueSignedToken({
    pathname: input.pathname,
    operations: ['put'],
    allowedContentTypes: input.allowedContentTypes,
    maximumSizeInBytes: input.maximumSizeInBytes,
    validUntil,
    storeId: getPrivateStoreId(),
  })
}

export async function createPrivatePackageReadUrl(value: string) {
  const blob = getPackageBlob(value)
  if (!blob) throw new Error('Paket dosyası güvenli Blob deposunda değil.')
  if (blob.access === 'public') return blob.url.toString()

  const validUntil = Date.now() + signedReadLifetimeMs
  const token = await issueSignedToken({
    pathname: blob.pathname,
    operations: ['get'],
    validUntil,
    storeId: blob.storeId,
  })
  const { presignedUrl } = await presignUrl(token, {
    operation: 'get',
    pathname: blob.pathname,
    validUntil,
    useCache: false,
    access: 'private',
  })
  return presignedUrl
}
