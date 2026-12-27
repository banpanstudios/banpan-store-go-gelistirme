import { randomBytes } from 'node:crypto'
import { publicKeyFingerprint, shortFingerprint } from './shared'

export const VERIFICATION_MARKER_NAME = 'storego-verification.txt'
export const VERIFICATION_MARKER_VALUE = '175069'
export const BANPAN_PUBLISHER_NAME = 'BANPAN Corporation'
export const BANPAN_MSIX_PUBLISHER = process.env.BANPAN_MSIX_PUBLISHER?.trim() || 'CN=BANPAN Corporation'
export const BANPAN_PUBLISHER_DN = process.env.BANPAN_PUBLISHER_DN?.trim() || 'CN=BANPAN Corporation, O=BANPAN Corporation, C=TR'

export type DeveloperStatus = 'pending' | 'verified' | 'trusted' | 'revoked'

export function createDeveloperId() {
  return `BANPAN-DEV-${randomBytes(4).toString('hex').toUpperCase()}`
}

export function developerKeyFingerprint(publicKeyPem: string) {
  return `sha256:${publicKeyFingerprint(publicKeyPem)}`
}

export function formatKeyFingerprint(publicKeyPem: string) {
  return shortFingerprint(developerKeyFingerprint(publicKeyPem))
}

export function isDeveloperAuthorized(status: string | null | undefined) {
  return status === 'verified' || status === 'trusted'
}

export function normalizeDn(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

export function publisherMatches(manifestPublisher: string, expectedPublishers: string[]) {
  const candidate = normalizeDn(manifestPublisher)
  return expectedPublishers.some((publisher) => normalizeDn(publisher) === candidate)
}

export type DeveloperSignaturePayload = {
  schema: 'banpan-developer-signature/v1'
  packageSha256: string
  packageName: string
  packageFileName: string
}

export function buildDeveloperPayload(payload: DeveloperSignaturePayload) {
  return payload
}
