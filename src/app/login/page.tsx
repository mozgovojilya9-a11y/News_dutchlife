'use client';

import { useActionState } from 'react';
import { login } from './actions';

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6">
      <h1 className="text-2xl font-bold">🎬 Новостная кухня</h1>
      <form action={action} className="flex flex-col gap-3">
        <input name="password" type="password" placeholder="Пароль" autoFocus className="input" required />
        {state?.error && <p className="text-sm text-red-400">{state.error}</p>}
        <button className="btn-primary" disabled={pending}>
          {pending ? 'Входим…' : 'Войти'}
        </button>
      </form>
    </main>
  );
}
