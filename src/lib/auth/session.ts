import { SignJWT, jwtVerify } from 'jose';

export const SESSION_COOKIE = 'session';
export const SESSION_MAX_AGE = 30 * 24 * 3600; // seconds

const key = (secret: string) => new TextEncoder().encode(secret);

export async function signSession(secret: string, now: Date = new Date()): Promise<string> {
  const iat = Math.floor(now.getTime() / 1000);
  return new SignJWT({ ok: true })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt(iat)
    .setExpirationTime(iat + SESSION_MAX_AGE)
    .sign(key(secret));
}

export async function verifySession(token: string | undefined, secret: string, now: Date = new Date()): Promise<boolean> {
  if (!token || !secret) return false;
  try {
    await jwtVerify(token, key(secret), { algorithms: ['HS256'], currentDate: now });
    return true;
  } catch {
    return false;
  }
}
