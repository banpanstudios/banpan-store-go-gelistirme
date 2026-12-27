import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { crexEntitlements, crexFonts, userContactDetails } from '@/lib/db/schema'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'
import { isAccountRestricted } from '@/lib/account-access'
import { isCrexAccountComplete } from '@/lib/crex-account'

export async function GET(request: NextRequest) {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return NextResponse.json({ error: 'Oturum açman gerekiyor.' }, { status: 401 })
  if (await isAccountRestricted(session.user.id)) return NextResponse.json({ error: 'Hesap kısıtlı olduğu için bu dosya indirilemiyor.' }, { status: 403 })
  const [contactDetails] = await db.select({ crexAccountEnabled: userContactDetails.crexAccountEnabled, phone: userContactDetails.phone, addressLine: userContactDetails.addressLine, city: userContactDetails.city, country: userContactDetails.country }).from(userContactDetails).where(eq(userContactDetails.userId, session.user.id)).limit(1)
  if (!isCrexAccountComplete(contactDetails)) return NextResponse.json({ error: 'Crex ürünü indirmek için Crex hesabını tamamlamalısın.' }, { status: 403 })

  const productId = request.nextUrl.searchParams.get('id')
  if (!productId || productId.length > 100) return NextResponse.json({ error: 'Ürün bulunamadı.' }, { status: 400 })
  const [product] = await db.select({ id: crexFonts.id, ownerId: crexFonts.ownerId, fileUrl: crexFonts.fileUrl, name: crexFonts.name, productType: crexFonts.productType }).from(crexFonts).where(and(eq(crexFonts.id, productId), eq(crexFonts.status, 'approved'))).limit(1)
  if (!product) return NextResponse.json({ error: 'Ürün bulunamadı.' }, { status: 404 })

  if (product.ownerId !== session.user.id) {
    const [entitlement] = await db.select({ id: crexEntitlements.id }).from(crexEntitlements).where(and(eq(crexEntitlements.userId, session.user.id), eq(crexEntitlements.itemType, product.productType), eq(crexEntitlements.itemId, product.id))).limit(1)
    if (!entitlement) return NextResponse.json({ error: 'Bu ürünü indirmek için Crex ile satın almanız gerekiyor' }, { status: 403 })
  }

  try {
    const blobResponse = await fetch(product.fileUrl, { cache: 'no-store' })
    if (!blobResponse.ok || !blobResponse.body) return NextResponse.json({ error: 'Ürün dosyasına şu anda ulaşılamıyor.' }, { status: 502 })
    const extension = new URL(product.fileUrl).pathname.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin'
    const safeName = `${product.name.replace(/[^a-zA-Z0-9_-]/g, '-')}.${extension}`
    const contentType = blobResponse.headers.get('content-type') ?? 'application/octet-stream'
    return new NextResponse(blobResponse.body, {
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${safeName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return NextResponse.json({ error: 'Ürün dosyasına şu anda ulaşılamıyor.' }, { status: 502 })
  }
}
