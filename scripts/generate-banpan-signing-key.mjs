#!/usr/bin/env node
/**
 * Generates the central BANPAN Ed25519 signing identity used to endorse store packages.
 * Run this locally on a trusted machine, then store the private key in Vercel's secret
 * environment (or an HSM/KMS). The private key is never written to source or logs.
 *
 * Usage: node scripts/generate-banpan-signing-key.mjs
 */
import { createPrivateKey, createPublicKey, createHash, generateKeyPairSync } from 'node:crypto'

const { privateKey, publicKey } = generateKeyPairSync('ed25519')
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString()
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString()
const fingerprint = createHash('sha256').update(createPublicKey(privatePem).export({ type: 'spki', format: 'der' })).digest('hex')

const envPrivate = privatePem.replace(/\n/g, '\\n')
console.log('BANPAN central signing key generated. Store these as Vercel project environment variables:')
console.log('')
console.log(`BANPAN_SIGNING_PRIVATE_KEY=${envPrivate}`)
console.log(`BANPAN_SIGNING_KEY_ID=banpan-central-${fingerprint.slice(0, 12)}`)
console.log('')
console.log('Public key (non-secret, for verification):')
console.log(publicPem)
console.log(`Public key SHA-256 fingerprint: ${fingerprint}`)
