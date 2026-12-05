'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { checkPassword } from '@/lib/auth/password';
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession } from '@/lib/auth/session';

export async function login(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const password = String(form.get('password') ?? '');
  if (!checkPassword(password, process.env.APP_PASSWORD ?? '')) return { error: 'Неверный пароль' };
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
