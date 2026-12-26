import { NextResponse } from 'next/server'

export function GET() {
  const publicKey = process.env.VAPID_PUBLIC_KEY
  if (!publicKey) return NextResponse.json({ error: 'Bildirim anahtarı yapılandırılmamış.' }, { status: 503 })
  return NextResponse.json({ publicKey }, { headers: { 'Cache-Control': 'public, max-age=3600' } })
}
