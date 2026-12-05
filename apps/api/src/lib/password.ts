import bcrypt from 'bcryptjs'
import {
  constantTimeEqual,
  fromBase64Url,
  toBase64Url,
} from './crypto'

const PBKDF2_ALGORITHM = 'pbkdf2-sha256'
// Cloudflare Workers Web Crypto rejects PBKDF2 iteration counts above 100,000.
const PBKDF2_ITERATIONS = 100_000
const PBKDF2_SALT_BYTES = 16
const PBKDF2_KEY_BITS = 256
const encoder = new TextEncoder()

export interface PasswordVerification {
  valid: boolean
  needsRehash: boolean
  newHash?: string
}

async function derivePbkdf2(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )

  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt,
      iterations,
      hash: 'SHA-256',
    },
    key,
    PBKDF2_KEY_BITS,
  )

  return new Uint8Array(bits)
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(PBKDF2_SALT_BYTES))
  const derived = await derivePbkdf2(password, salt, PBKDF2_ITERATIONS)

  return [
    PBKDF2_ALGORITHM,
    PBKDF2_ITERATIONS,
    toBase64Url(salt),
    toBase64Url(derived),
  ].join('$')
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<PasswordVerification> {
  if (storedHash.startsWith('$2')) {
    const valid = await bcrypt.compare(password, storedHash)

    if (!valid) {
      return { valid: false, needsRehash: false }
    }

    return {
      valid: true,
      needsRehash: true,
      newHash: await hashPassword(password),
    }
  }

  const [algorithm, iterationText, saltText, hashText] = storedHash.split('$')
  const iterations = Number(iterationText)

  if (
    algorithm !== PBKDF2_ALGORITHM ||
    !Number.isInteger(iterations) ||
    iterations <= 0 ||
    !saltText ||
    !hashText
  ) {
    return { valid: false, needsRehash: false }
  }

  const salt = fromBase64Url(saltText)
  const expected = fromBase64Url(hashText)
  const actual = await derivePbkdf2(password, salt, iterations)
  const valid = constantTimeEqual(actual, expected)

  return {
    valid,
    needsRehash: valid && iterations !== PBKDF2_ITERATIONS,
    newHash:
      valid && iterations !== PBKDF2_ITERATIONS
        ? await hashPassword(password)
        : undefined,
  }
}
