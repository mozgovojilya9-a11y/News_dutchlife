import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (s: string) => createHash('sha256').update(s, 'utf8').digest();

export function checkPassword(input: string, expected: string): boolean {
  if (!input || !expected) return false;
  return timingSafeEqual(digest(input), digest(expected));
}
