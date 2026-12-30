import { requireAdmin } from '@/app/actions/admin'
import { db } from '@/lib/db'
import { apps, storeUpdates } from '@/lib/db/schema'
import { getPackageBlob, readPackageBlob } from '@/lib/blob-packages'
import { and, eq, ne } from 'drizzle-orm'

export async function GET(_request: Request, { params }: { params: Promise<{ kind: string; id: string }> }) {
  try {
    await requireAdmin()
  } catch {
    return new Response('Unauthorized', { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
  }

  const { kind, id } = await params
  if (!/^[a-zA-Z0-9_-]{10,80}$/.test(id)) return new Response('Not found', { status: 404 })

  let packageUrl: string | null = null
  let fileName = ''
  if (kind === 'apps') {
    const [app] = await db.select({ packageUrl: apps.packageUrl, fileName: apps.packageFileName }).from(apps).where(and(eq(apps.id, id), ne(apps.status, 'published'))).limit(1)
    packageUrl = app?.packageUrl ?? null
    fileName = app?.fileName ?? ''
  } else if (kind === 'updates') {
    const [update] = await db.select({ packageUrl: storeUpdates.packageUrl, fileName: storeUpdates.packageFileName }).from(storeUpdates).where(and(eq(storeUpdates.id, id), ne(storeUpdates.status, 'published'))).limit(1)
    packageUrl = update?.packageUrl ?? null
    fileName = update?.fileName ?? ''
  } else {
    return new Response('Not found', { status: 404 })
  }

  if (!packageUrl || !getPackageBlob(packageUrl)) return new Response('Not found', { status: 404 })

  try {
    const packageResponse = await readPackageBlob(packageUrl)
    if (!packageResponse.ok || !packageResponse.body) return new Response('Package unavailable', { status: 502 })
    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 180) || 'package.zip'
    return new Response(packageResponse.body, {
      headers: {
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Package unavailable', { status: 502, headers: { 'Cache-Control': 'private, no-store' } })
  }
}
