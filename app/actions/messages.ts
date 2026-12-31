'use server'

import { randomUUID } from 'node:crypto'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { directMessages, user, userMessageBlocks } from '@/lib/db/schema'
import { isAccountRestricted } from '@/lib/account-access'
import { and, desc, eq, gt, ilike, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

async function getViewerId() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) throw new Error('Oturum açman gerekiyor.')
  if (await isAccountRestricted(session.user.id)) throw new Error('Bu hesap şu anda mesajlaşamaz.')
  return session.user.id
}

async function hasBlockBetween(viewerId: string, otherId: string) {
  const [block] = await db.select({ blockerId: userMessageBlocks.blockerId })
    .from(userMessageBlocks)
    .where(or(
      and(eq(userMessageBlocks.blockerId, viewerId), eq(userMessageBlocks.blockedId, otherId)),
      and(eq(userMessageBlocks.blockerId, otherId), eq(userMessageBlocks.blockedId, viewerId)),
    ))
    .limit(1)
  return Boolean(block)
}

export async function searchDirectMessageUsers(rawQuery: string) {
  const viewerId = await getViewerId()
  if (typeof rawQuery !== 'string') return []
  const query = rawQuery.trim().replace(/[%_\\]/g, '').slice(0, 48)
  if (query.length < 2) return []
  const matches = await db.select({ id: user.id, name: user.name, image: user.image })
    .from(user)
    .where(and(eq(user.isSuspended, false), eq(user.isClosed, false), eq(user.banned, false), ne(user.id, viewerId), ilike(user.name, `%${query}%`)))
    .limit(30)
  if (!matches.length) return []
  const ids = matches.map((item) => item.id)
  const blocks = await db.select({ blockerId: userMessageBlocks.blockerId, blockedId: userMessageBlocks.blockedId })
    .from(userMessageBlocks)
    .where(or(
      and(eq(userMessageBlocks.blockerId, viewerId), inArray(userMessageBlocks.blockedId, ids)),
      and(inArray(userMessageBlocks.blockerId, ids), eq(userMessageBlocks.blockedId, viewerId)),
    ))
  const excluded = new Set(blocks.flatMap((item) => [item.blockedId, item.blockerId]))
  return matches.filter((item) => !excluded.has(item.id))
}

export async function listDirectConversations() {
  const viewerId = await getViewerId()
  const recent = await db.select({ id: directMessages.id, senderId: directMessages.senderId, recipientId: directMessages.recipientId, body: directMessages.body, createdAt: directMessages.createdAt, readAt: directMessages.readAt })
    .from(directMessages)
    .where(or(eq(directMessages.senderId, viewerId), eq(directMessages.recipientId, viewerId)))
    .orderBy(desc(directMessages.createdAt))
    .limit(150)
  if (!recent.length) return []
  const otherIds = [...new Set(recent.map((message) => message.senderId === viewerId ? message.recipientId : message.senderId))]
  const accounts = await db.select({ id: user.id, name: user.name, image: user.image, isSuspended: user.isSuspended, isClosed: user.isClosed, banned: user.banned })
    .from(user)
    .where(inArray(user.id, otherIds))
  const blocks = await db.select({ blockerId: userMessageBlocks.blockerId, blockedId: userMessageBlocks.blockedId })
    .from(userMessageBlocks)
    .where(or(eq(userMessageBlocks.blockerId, viewerId), eq(userMessageBlocks.blockedId, viewerId)))
  const blockedIds = new Set(blocks.map((item) => item.blockerId === viewerId ? item.blockedId : item.blockerId))
  const activeAccounts = new Map(accounts.filter((account) => !account.isSuspended && !account.isClosed && !account.banned && !blockedIds.has(account.id)).map((account) => [account.id, account]))
  const latestByUser = new Map<string, (typeof recent)[number]>()
  const unreadByUser = new Map<string, number>()
  for (const message of recent) {
    const otherId = message.senderId === viewerId ? message.recipientId : message.senderId
    if (!latestByUser.has(otherId)) latestByUser.set(otherId, message)
    if (message.senderId === otherId && message.recipientId === viewerId && !message.readAt) unreadByUser.set(otherId, (unreadByUser.get(otherId) ?? 0) + 1)
  }
  return [...latestByUser.entries()]
    .filter(([otherId]) => activeAccounts.has(otherId))
    .map(([otherId, latest]) => ({
      user: { id: otherId, name: activeAccounts.get(otherId)!.name, image: activeAccounts.get(otherId)!.image },
      preview: latest.body,
      createdAt: latest.createdAt.toISOString(),
      unreadCount: unreadByUser.get(otherId) ?? 0,
    }))
}

export async function getDirectMessages(otherId: string) {
  const viewerId = await getViewerId()
  if (typeof otherId !== 'string' || otherId.length < 1 || otherId.length > 128 || otherId === viewerId) return []
  if (await isAccountRestricted(otherId) || await hasBlockBetween(viewerId, otherId)) return []
  await db.update(directMessages).set({ readAt: new Date() })
    .where(and(eq(directMessages.senderId, otherId), eq(directMessages.recipientId, viewerId), isNull(directMessages.readAt)))
  const messages = await db.select({ id: directMessages.id, senderId: directMessages.senderId, body: directMessages.body, createdAt: directMessages.createdAt, readAt: directMessages.readAt })
    .from(directMessages)
    .where(or(
      and(eq(directMessages.senderId, viewerId), eq(directMessages.recipientId, otherId)),
      and(eq(directMessages.senderId, otherId), eq(directMessages.recipientId, viewerId)),
    ))
    .orderBy(desc(directMessages.createdAt))
    .limit(100)
  return messages.reverse().map((message) => ({ ...message, createdAt: message.createdAt.toISOString(), readAt: message.readAt?.toISOString() ?? null }))
}

export async function sendDirectMessage(otherId: string, rawBody: string) {
  const viewerId = await getViewerId()
  if (typeof otherId !== 'string' || otherId.length < 1 || otherId.length > 128 || otherId === viewerId || typeof rawBody !== 'string') throw new Error('Mesaj bilgisi geçersiz.')
  const body = rawBody.trim()
  if (!body || body.length > 2000) throw new Error('Mesaj 1 ile 2000 karakter arasında olmalı.')
  const [recipient] = await db.select({ id: user.id }).from(user).where(and(eq(user.id, otherId), eq(user.isSuspended, false), eq(user.isClosed, false), eq(user.banned, false))).limit(1)
  if (!recipient || await isAccountRestricted(otherId) || await hasBlockBetween(viewerId, otherId)) throw new Error('Bu kullanıcı ile sohbet açılamıyor.')
  const [rate] = await db.select({ count: sql<number>`count(*)::int` }).from(directMessages).where(and(eq(directMessages.senderId, viewerId), gt(directMessages.createdAt, new Date(Date.now() - 60_000))))
  if (Number(rate?.count ?? 0) >= 10) throw new Error('Bir dakika içinde en fazla 10 mesaj gönderebilirsin.')
  const [message] = await db.insert(directMessages).values({ id: randomUUID(), senderId: viewerId, recipientId: otherId, body }).returning({ id: directMessages.id, senderId: directMessages.senderId, body: directMessages.body, createdAt: directMessages.createdAt, readAt: directMessages.readAt })
  revalidatePath('/')
  return { ...message, createdAt: message.createdAt.toISOString(), readAt: null }
}

export async function listBlockedDirectMessageUsers() {
  const viewerId = await getViewerId()
  return db.select({ id: user.id, name: user.name, image: user.image })
    .from(userMessageBlocks)
    .innerJoin(user, eq(user.id, userMessageBlocks.blockedId))
    .where(eq(userMessageBlocks.blockerId, viewerId))
    .orderBy(user.name)
    .limit(100)
}

export async function blockDirectMessageUser(otherId: string) {
  const viewerId = await getViewerId()
  if (typeof otherId !== 'string' || otherId.length < 1 || otherId.length > 128 || otherId === viewerId) throw new Error('Kullanıcı seçimi geçersiz.')
  await db.insert(userMessageBlocks).values({ blockerId: viewerId, blockedId: otherId }).onConflictDoNothing()
  revalidatePath('/')
  return { ok: true }
}

export async function unblockDirectMessageUser(otherId: string) {
  const viewerId = await getViewerId()
  if (typeof otherId !== 'string' || otherId.length < 1 || otherId.length > 128 || otherId === viewerId) throw new Error('Kullanıcı seçimi geçersiz.')
  await db.delete(userMessageBlocks).where(and(eq(userMessageBlocks.blockerId, viewerId), eq(userMessageBlocks.blockedId, otherId)))
  revalidatePath('/')
  return { ok: true }
}
