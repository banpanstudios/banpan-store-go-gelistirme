import { NextResponse } from 'next/server'
import { getStoreRuntime } from '@/lib/store-settings'

export const dynamic = 'force-dynamic'

export async function GET() {
  const runtime = await getStoreRuntime()
  return NextResponse.json(runtime, { headers: { 'Cache-Control': 'no-store' } })
}
