'use server'

import { createHmac } from 'node:crypto'
import { cookies } from 'next/headers'
import { db } from '@/lib/db'
import { apps, user } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { redirect } from 'next/navigation'

const ADMIN_USERNAME = 'storego'
const ADMIN_PASSWORD = 'SU1933'
const COOKIE_NAME = 'storego-admin'

function signature() {
  return createHmac('sha256', process.env.BETTER_AUTH_SECRET ?? 'storego-admin-secret').update('storego-admin').digest('hex')
}

export async function adminLogin(formData: FormData) {
  const username = String(formData.get('username') ?? '')
  const password = String(formData.get('password') ?? '')
  if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) redirect('/admin/login?error=1')
  const store = await cookies()
  store.set(COOKIE_NAME, signature(), { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 8 })
  redirect('/admin')
}

export async function requireAdmin() {
  const value = (await cookies()).get(COOKIE_NAME)?.value
  if (!value || value !== signature()) redirect('/admin/login')
}

export async function verifyDeveloper(userId: string) {
  await requireAdmin()
  await db.update(user).set({ emailVerified: true, updatedAt: new Date() }).where(eq(user.id, userId))
  redirect('/admin?verified=1')
}

export async function adminLogout() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
  redirect('/admin/login')
}

export async function getAdminData() {
  await requireAdmin()
  const users = await db.select({ id: user.id, name: user.name, email: user.email, emailVerified: user.emailVerified, createdAt: user.createdAt }).from(user)
  const publishedApps = await db.select({ id: apps.id, name: apps.name, userId: apps.userId, status: apps.status, createdAt: apps.createdAt }).from(apps).where(eq(apps.status, 'published'))
  return { users, publishedApps }
}
