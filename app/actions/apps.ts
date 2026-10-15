'use server'

import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { apps, publishRequests } from '@/lib/db/schema'
import { headers } from 'next/headers'
import { and, eq } from 'drizzle-orm'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function userId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/sign-in')
  return session.user.id
}

export async function createApp(formData: FormData) {
  const ownerId = await userId()
  const name = String(formData.get('name') || '').trim()
  const description = String(formData.get('description') || '').trim()
  const category = String(formData.get('category') || 'Productivity')
  if (name.length < 2 || description.length < 10) throw new Error('Uygulama adı ve açıklaması gerekli.')
  const id = crypto.randomUUID()
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${id.slice(0, 6)}`
  await db.insert(apps).values({ id, userId: ownerId, name, slug, category, description, icon: name.slice(0, 1).toUpperCase() })
  revalidatePath('/')
}

export async function submitPublishRequest(formData: FormData) {
  const ownerId = await userId()
  const appId = String(formData.get('appId'))
  const answers = {
    content: String(formData.get('content') || ''),
    privacy: String(formData.get('privacy') || ''),
    permissions: String(formData.get('permissions') || ''),
    support: String(formData.get('support') || ''),
  }
  await db.insert(publishRequests).values({ id: crypto.randomUUID(), appId, userId: ownerId, answers })
  await db.update(apps).set({ status: 'in_review', updatedAt: new Date() }).where(and(eq(apps.id, appId), eq(apps.userId, ownerId)))
  revalidatePath('/')
}
