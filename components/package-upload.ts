import { upload } from '@vercel/blob/client'

export function uploadPackageFile(file: File, userId: string, onProgress: (percentage: number) => void) {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const pathname = `packages/${safeUserId}/${crypto.randomUUID()}-${safeFilename}`

  return upload(pathname, file, {
    access: 'public',
    handleUploadUrl: '/api/packages/upload',
    contentType: file.type || 'application/octet-stream',
    multipart: file.size > 4.5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}
