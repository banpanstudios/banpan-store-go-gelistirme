import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, eq, gt, isNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { storeAdminChallenges } from '@/lib/db/schema'

const lifetimeMs = 4 * 60 * 1000

type CaptchaPayload = { id: string; expiresAt: number }

function captchaSecret() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error('Challenge signing is not configured.')
  return secret
}

function sign(value: string) {
  return createHmac('sha256', captchaSecret()).update(value).digest('base64url')
}

function shuffledPieces() {
  const pieces = [0, 1, 2, 3]
  for (let index = pieces.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1)
    ;[pieces[index], pieces[swapIndex]] = [pieces[swapIndex], pieces[index]]
  }
  return pieces
}

export async function createAdminChallenge() {
  const id = randomUUID()
  const expiresAt = new Date(Date.now() + lifetimeMs)
  const targetOrder = shuffledPieces()
  const pieceOrder = shuffledPieces()
  const answer = targetOrder.join(',')
  const payload: CaptchaPayload = { id, expiresAt: expiresAt.getTime() }
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const token = `${encoded}.${sign(encoded)}`
  await db.delete(storeAdminChallenges).where(lt(storeAdminChallenges.expiresAt, new Date()))
  await db.insert(storeAdminChallenges).values({ id, expiresAt, answer })
  return { targetOrder, pieceOrder, token }
}

export async function verifyAdminChallenge(token: string, answer: string) {
  const [encoded, signature] = token.split('.')
  if (!encoded || !signature || !answer.trim()) return false
  const expectedSignature = sign(encoded)
  const candidate = Buffer.from(signature)
  const expected = Buffer.from(expectedSignature)
  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return false
  let payload: CaptchaPayload
  try {
    payload = JSON.parse(Buffer.from(encoded, 'base64url').toString()) as CaptchaPayload
  } catch {
    return false
  }
  const now = new Date()
  if (!payload.id || payload.expiresAt <= now.getTime()) return false
  const consumed = await db.update(storeAdminChallenges).set({ usedAt: now }).where(and(eq(storeAdminChallenges.id, payload.id), isNull(storeAdminChallenges.usedAt), gt(storeAdminChallenges.expiresAt, now))).returning({ answer: storeAdminChallenges.answer })
  if (consumed.length !== 1 || !consumed[0].answer) return false
  return answer.trim() === consumed[0].answer
}
