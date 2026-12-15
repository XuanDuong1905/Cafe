import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

const SCRYPT_PREFIX = 'scrypt';
const KEY_LENGTH = 32;

/**
 * Hashes password using Node.js scrypt with format `scrypt$<salt>$<derivedHex>`.
 * Matches TV2's `prisma/seed.ts` format for seamless PostgreSQL integration.
 */
export function hashPassword(password: string, salt?: string): string {
  const usedSalt = salt ?? randomBytes(16).toString('hex');
  const derived = scryptSync(password, usedSalt, KEY_LENGTH).toString('hex');
  return `${SCRYPT_PREFIX}$${usedSalt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== SCRYPT_PREFIX) {
    return false;
  }

  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex || expectedHex.length !== KEY_LENGTH * 2) {
    return false;
  }

  const expectedBuffer = Buffer.from(expectedHex, 'hex');
  if (expectedBuffer.length !== KEY_LENGTH) {
    return false;
  }

  const actualBuffer = scryptSync(password, salt, KEY_LENGTH);
  return timingSafeEqual(actualBuffer, expectedBuffer);
}
