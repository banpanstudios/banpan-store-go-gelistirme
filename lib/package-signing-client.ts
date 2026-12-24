'use client'

import { createSHA256 } from 'hash-wasm'

const pbkdf2Iterations = 250_000
const encoder = new TextEncoder()

type EncryptedKeyFile = {
  version: 1
  algorithm: 'Ed25519'
  kdf: 'PBKDF2-SHA256'
  iterations: number
  encryption: 'AES-GCM'
  salt: string
  iv: string
  ciphertext: string
}

function toBase64(bytes: Uint8Array) {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary)
}

function fromBase64(value: string) {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0))
}

function toPem(label: string, bytes: Uint8Array) {
  const encoded = toBase64(bytes).match(/.{1,64}/g)?.join('\n') ?? ''
  return `-----BEGIN ${label}-----\n${encoded}\n-----END ${label}-----`
}

function toBase64Url(bytes: Uint8Array) {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

async function deriveEncryptionKey(passphrase: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: pbkdf2Iterations, hash: 'SHA-256' }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function createEncryptedDeveloperKey(passphrase: string) {
  if (passphrase.length < 12 || passphrase.length > 200) throw new Error('Özel anahtar parolası en az 12 karakter olmalı.')
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' } as AlgorithmIdentifier, true, ['sign', 'verify']) as CryptoKeyPair
  const privateBytes = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey))
  const publicBytes = new Uint8Array(await crypto.subtle.exportKey('spki', pair.publicKey))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encryptionKey = await deriveEncryptionKey(passphrase, salt)
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, encryptionKey, privateBytes))
  privateBytes.fill(0)

  const keyFile: EncryptedKeyFile = {
    version: 1,
    algorithm: 'Ed25519',
    kdf: 'PBKDF2-SHA256',
    iterations: pbkdf2Iterations,
    encryption: 'AES-GCM',
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(ciphertext),
  }

  return { publicKeyPem: toPem('PUBLIC KEY', publicBytes), encryptedPrivateKey: JSON.stringify(keyFile, null, 2) }
}

export async function signPackageFile(file: File, keyFile: File, passphrase: string) {
  if (keyFile.size > 24_000) throw new Error('Özel anahtar yedeği geçersiz.')
  let envelope: EncryptedKeyFile
  try {
    envelope = JSON.parse(await keyFile.text()) as EncryptedKeyFile
  } catch {
    throw new Error('Şifreli geliştirici anahtarı dosyası okunamadı.')
  }
  if (envelope.version !== 1 || envelope.algorithm !== 'Ed25519' || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== pbkdf2Iterations || envelope.encryption !== 'AES-GCM') {
    throw new Error('Bu geliştirici anahtarı biçimi desteklenmiyor.')
  }

  let privateBytes: Uint8Array
  try {
    const encryptionKey = await deriveEncryptionKey(passphrase, fromBase64(envelope.salt))
    privateBytes = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(envelope.iv) }, encryptionKey, fromBase64(envelope.ciphertext)))
  } catch {
    throw new Error('Özel anahtar parolası yanlış veya yedek dosyası bozuk.')
  }

  let privateKey: CryptoKey
  try {
    privateKey = await crypto.subtle.importKey('pkcs8', privateBytes, { name: 'Ed25519' } as AlgorithmIdentifier, false, ['sign'])
  } catch {
    privateBytes.fill(0)
    throw new Error('Şifreli dosyadan Ed25519 özel anahtarı çıkarılamadı.')
  }
  privateBytes.fill(0)

  const hasher = await createSHA256()
  hasher.init()
  const reader = file.stream().getReader()
  let total = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > 250 * 1024 * 1024) {
        await reader.cancel()
        throw new Error('Paket boyutu 250 MB sınırını aşıyor.')
      }
      hasher.update(value)
    }
  } finally {
    reader.releaseLock()
  }

  const digest = hasher.digest('binary') as Uint8Array
  const sha256 = Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('')
  const signature = new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' } as AlgorithmIdentifier, privateKey, digest))
  return { sha256, signature: toBase64Url(signature) }
}
