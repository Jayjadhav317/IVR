import { createHash, timingSafeEqual } from 'node:crypto';

export const hashSecret = (text) => createHash('sha256').update(text).digest('hex');

/** Compares in constant time, so response times reveal nothing about the secret. */
export function matchesHash(text, hash) {
  return timingSafeEqual(Buffer.from(hashSecret(text)), Buffer.from(hash));
}
