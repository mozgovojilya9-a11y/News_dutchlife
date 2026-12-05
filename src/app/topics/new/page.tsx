'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { addCustomTopic } from './actions';

export default function NewTopicPage() {
  const [state, action, pending] = useActionState(addCustomTopic, undefined);
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-4 pb-24">
      <Link href="/" className="text-sm text-zinc-400">
        ← Лента
      </Link>
      <h1 className="text-2xl font-bold">+ Своя тема</h1>
      <form action={action} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm text-zinc-300">
          Ссылка
          <input name="url" type="url" inputMode="url" placeholder="https://…" className="input" />
        </label>
        <label className="flex flex-col gap-1 text-sm text-zinc-300">
          Что там происходит
          <span className="text-xs text-zinc-500">Необязательно, но для TikTok и Instagram нужно: оттуда текст не читается</span>
          <textarea name="note" rows={5} placeholder="Например: парень сделал предложение девушке через табло на стадионе, а она…" className="input" />
        </label>
        {state?.error && <p className="text-sm text-red-400">{state.error}</p>}
        <button className="btn-primary" disabled={pending}>
          {pending ? '⏳ Разбираю тему…' : 'Добавить'}
        </button>
      </form>
    </main>
  );
}
