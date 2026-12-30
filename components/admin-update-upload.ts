import { uploadPresigned } from '@vercel/blob/client'

export type StoreUpdateMetadata = { version: string; title: string; releaseNotes: string }

export function uploadStoreUpdatePackage(file: File, metadata: StoreUpdateMetadata, onProgress: (percentage: number) => void) {
  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const pathname = `store-updates/${crypto.randomUUID()}-${safeFilename}`

  return uploadPresigned(pathname, file, {
    access: 'private',
    handleUploadUrl: '/api/admin/updates/upload',
    contentType: file.type || 'application/octet-stream',
    clientPayload: JSON.stringify({ ...metadata, packageFileName: file.name }),
    multipart: file.size > 4.5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}
