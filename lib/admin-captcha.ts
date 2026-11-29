import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto'
import { and, eq, gt, isNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { storeAdminChallenges } from '@/lib/db/schema'

const lifetimeMs = 4 * 60 * 1000

type CaptchaPayload = { id: string; answer: string; expiresAt: number }

function captchaSecret() {
  const secret = process.env.BETTER_AUTH_SECRET
  if (!secret) throw new Error('Challenge signing is not configured.')
  return secret
}

function sign(value: string) {
  return createHmac('sha256', captchaSecret()).update(value).digest('base64url')
}

function randomChoice<T>(values: T[]) {
  return values[randomInt(values.length)]
}

function makePrompt() {
  const mode = randomInt(10)
  if (mode === 0) {
    const a = randomInt(3, 18)
    const b = randomInt(2, 14)
    return { prompt: `${a} + ${b} kaç eder?`, answer: String(a + b) }
  }
  if (mode === 1) {
    const word = randomChoice(['MAVI', 'KITAP', 'MOTOR', 'BULUT'])
    return { prompt: `“${word}” kelimesini tersten yaz.`, answer: [...word].reverse().join('') }
  }
  if (mode === 2) {
    const letter = randomChoice(['A', 'B', 'C', 'D', 'E'])
    const sequence = Array.from({ length: 11 }, () => randomChoice(['A', 'B', 'C', 'D', 'E'])).join('')
    return { prompt: `Dizide ${letter} harfi kaç kez var? ${sequence}`, answer: String([...sequence].filter((item) => item === letter).length) }
  }
  if (mode === 3) {
    const numbers = Array.from(new Set(Array.from({ length: 3 }, () => randomInt(2, 30))))
    while (numbers.length < 3) numbers.push(randomInt(31, 60))
    return { prompt: `Sayıları küçükten büyüğe sırala: ${numbers.join(', ')}`, answer: [...numbers].sort((a, b) => a - b).join(' ') }
  }
  if (mode === 4) {
    const numbers = Array.from({ length: 3 }, () => randomInt(2, 90))
    return { prompt: `En büyük sayıyı yaz: ${numbers.join(', ')}`, answer: String(Math.max(...numbers)) }
  }
  if (mode === 5) {
    const a = randomInt(2, 9)
    const b = randomInt(2, 9)
    return { prompt: `${a} × ${b} kaç eder?`, answer: String(a * b) }
  }
  if (mode === 6) {
    const a = randomInt(3, 16)
    const b = randomInt(2, 12)
    const c = randomInt(2, 9)
    return { prompt: `Önce ${a} + ${b} işlemini, ardından sonuçtan ${c} çıkarma işlemini yap. Sonuç nedir?`, answer: String(a + b - c) }
  }
  if (mode === 7) {
    const word = randomChoice(['KODLAMA', 'GUVENLIK', 'MAGAZA', 'YAZILIM'])
    const reversed = [...word].reverse().join('')
    return { prompt: `“${word}” kelimesini tersten yaz ve ilk harfini büyük harfle gir.`, answer: reversed }
  }
  if (mode === 8) {
    const sequence = Array.from({ length: 12 }, () => randomChoice(['K', 'L', 'M', 'N']))
    const target = randomChoice(['K', 'L', 'M', 'N'])
    const adjacentPairs = sequence.slice(0, -1).filter((letter, index) => letter === target && sequence[index + 1] === target).length
    return { prompt: `Dizide yan yana kaç “${target}${target}” çifti var? ${sequence.join(' ')}`, answer: String(adjacentPairs) }
  }
  const values = Array.from({ length: 3 }, () => randomInt(3, 20))
  const total = values[0] + values[1] + values[2]
  return { prompt: `Üç sayıyı topla, sonra toplamı 2 ile çarp: ${values.join(', ')}`, answer: String(total * 2) }
}

export async function createAdminChallenge() {
  const id = randomUUID()
  const expiresAt = new Date(Date.now() + lifetimeMs)
  const challenge = makePrompt()
  const payload: CaptchaPayload = { id, answer: challenge.answer, expiresAt: expiresAt.getTime() }
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url')
  const token = `${encoded}.${sign(encoded)}`
  await db.delete(storeAdminChallenges).where(lt(storeAdminChallenges.expiresAt, new Date()))
  await db.insert(storeAdminChallenges).values({ id, expiresAt })
  return { prompt: challenge.prompt, token }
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
  const consumed = await db.update(storeAdminChallenges).set({ usedAt: now }).where(and(eq(storeAdminChallenges.id, payload.id), isNull(storeAdminChallenges.usedAt), gt(storeAdminChallenges.expiresAt, now))).returning({ id: storeAdminChallenges.id })
  if (consumed.length !== 1) return false
  return answer.trim().toLowerCase() === payload.answer.trim().toLowerCase()
}
