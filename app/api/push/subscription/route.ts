import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { pushSubscriptions } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user || await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Oturum doğrulanamadı.' }, { status: 401 })

  let input: unknown
  try {
    input = await request.json()
  } catch {
    return NextResponse.json({ error: 'Abonelik bilgisi okunamadı.' }, { status: 400 })
  }

  if (!input || typeof input !== 'object') return NextResponse.json({ error: 'Abonelik bilgisi geçersiz.' }, { status: 400 })
  const value = input as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } }
  const endpoint = typeof value.endpoint === 'string' ? value.endpoint : ''
  const p256dh = typeof value.keys?.p256dh === 'string' ? value.keys.p256dh : ''
  const authKey = typeof value.keys?.auth === 'string' ? value.keys.auth : ''
  try {
    const parsedEndpoint = new URL(endpoint)
    if (parsedEndpoint.protocol !== 'https:' || endpoint.length > 2048 || p256dh.length < 20 || p256dh.length > 200 || authKey.length < 10 || authKey.length > 100) throw new Error('invalid')
  } catch {
    return NextResponse.json({ error: 'Abonelik bilgisi geçersiz.' }, { status: 400 })
  }

  await db.insert(pushSubscriptions).values({ id: crypto.randomUUID(), userId: session.user.id, endpoint, p256dh, auth: authKey }).onConflictDoUpdate({
    target: pushSubscriptions.endpoint,
    set: { p256dh, auth: authKey, updatedAt: new Date() },
    where: eq(pushSubscriptions.userId, session.user.id),
  })
  const [ownedSubscription] = await db.select({ id: pushSubscriptions.id }).from(pushSubscriptions).where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, session.user.id))).limit(1)
  if (!ownedSubscription) return NextResponse.json({ error: 'Bu cihaz başka bir hesapla eşleştirilmiş.' }, { status: 409 })
  return NextResponse.json({ ok: true })
}

export async function DELETE(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açmanız gerekiyor.' }, { status: 401 })
  let endpoint = ''
  try {
    const body = await request.json() as { endpoint?: unknown }
    endpoint = typeof body.endpoint === 'string' ? body.endpoint : ''
    if (!endpoint || endpoint.length > 2048 || new URL(endpoint).protocol !== 'https:') throw new Error('invalid')
  } catch {
    return NextResponse.json({ error: 'Abonelik bilgisi geçersiz.' }, { status: 400 })
  }
  await db.delete(pushSubscriptions).where(and(eq(pushSubscriptions.userId, session.user.id), eq(pushSubscriptions.endpoint, endpoint)))
  return NextResponse.json({ ok: true })
}
