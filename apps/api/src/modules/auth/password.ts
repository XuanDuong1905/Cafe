import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(scryptCallback);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 32)) as Buffer;
  return `scrypt$${salt}$${hash.toString('hex')}`;
}
export async function verifyPassword(password: string, encoded: string) {
  const [method, salt, hex] = encoded.split('$');
  if (method !== 'scrypt' || !salt || !hex || !/^[a-f0-9]{64}$/.test(hex))
    return false;
  const hash = (await scrypt(password, salt, 32)) as Buffer;
  return timingSafeEqual(hash, Buffer.from(hex, 'hex'));
}
