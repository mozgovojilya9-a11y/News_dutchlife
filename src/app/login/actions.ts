'use server';

import { cookies, headers } from 'next/headers';
import { getDb } from '@/db/client';
import { lockedMinutes, recordFailure, recordSuccess } from '@/lib/auth/throttle';
import { redirect } from 'next/navigation';
import { checkPassword } from '@/lib/auth/password';
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession } from '@/lib/auth/session';

export async function login(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const password = String(form.get('password') ?? '');
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? h.get('x-real-ip') ?? 'unknown').split(',')[0].trim();
  const db = getDb();
  const wait = await lockedMinutes(db, ip);
  if (wait) return { error: `Слишком много попыток. Попробуй через ${wait} мин.` };
  if (!checkPassword(password, process.env.APP_PASSWORD ?? '')) {
    await recordFailure(db, ip);
    return { error: 'Неверный пароль' };
  }
  await recordSuccess(db, ip);
  const token = await signSession(process.env.SESSION_SECRET ?? '');
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: SESSION_MAX_AGE,
    path: '/',
  });
  redirect('/');
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect('/login');
}
