import { uploadPresigned } from '@vercel/blob/client'

export function uploadPackageFile(file: File, userId: string, onProgress: (percentage: number) => void, signature: { packageName: string; sha256: string; signature: string }) {
  const safeUserId = userId.replace(/[^a-zA-Z0-9_-]/g, '')
  const safeFilename = file.name.replace(/[^a-zA-Z0-9._-]/g, '-')
  const pathname = `packages/${safeUserId}/${crypto.randomUUID()}-${safeFilename}`

  return uploadPresigned(pathname, file, {
    access: 'private',
    handleUploadUrl: '/api/packages/upload',
    contentType: file.type || 'application/octet-stream',
    clientPayload: JSON.stringify({ packageName: signature.packageName, packageFileName: file.name, packageSha256: signature.sha256, packageSignature: signature.signature }),
    multipart: file.size > 4.5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => onProgress(Math.round(percentage)),
  })
}
