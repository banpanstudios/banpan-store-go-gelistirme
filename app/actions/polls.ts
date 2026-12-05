'use server'

import { auth } from '@/lib/auth'
import { isAccountRestricted } from '@/lib/account-access'
import { db } from '@/lib/db'
import { storePollResponses } from '@/lib/db/schema'
import { cms } from '@/lib/cms'
import { and, eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

export async function submitPollVote(pollSlug: string, optionId: string) {
  if (!/^[a-z0-9-]{1,120}$/.test(pollSlug) || optionId.length > 120) {
    return { ok: false as const, error: 'Anket seçimi geçersiz.' }
  }

  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return { ok: false as const, error: 'Oy kullanmak için giriş yapmalısın.' }
  if (await isAccountRestricted(session.user.id)) return { ok: false as const, error: 'Hesabın kısıtlı olduğu için oy kullanamıyorsun.' }
  if (!session.user.twoFactorEnabled) return { ok: false as const, error: 'Oy kullanmadan önce zorunlu iki adımlı doğrulamayı etkinleştir.' }

  const poll = await cms.getEntry('polls', pollSlug)
  if (!poll || poll.data.status !== 'published') return { ok: false as const, error: 'Bu anket artık yanıt kabul etmiyor.' }
  if (!poll.data.options.some((option) => option.id === optionId)) return { ok: false as const, error: 'Seçilen yanıt bu ankette bulunmuyor.' }

  const existing = await db.select({ id: storePollResponses.id }).from(storePollResponses).where(and(eq(storePollResponses.pollSlug, pollSlug), eq(storePollResponses.userId, session.user.id))).limit(1)
  if (existing.length) return { ok: false as const, error: 'Bu ankette zaten oy kullandın.' }

  const inserted = await db.insert(storePollResponses).values({ id: crypto.randomUUID(), pollSlug, userId: session.user.id, optionId }).onConflictDoNothing().returning({ id: storePollResponses.id })
  if (!inserted.length) return { ok: false as const, error: 'Bu ankette zaten oy kullandın.' }

  revalidatePath('/community')
  return { ok: true as const }
}
