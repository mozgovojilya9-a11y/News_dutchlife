'use client';

import { useState, useTransition } from 'react';
import { refreshFeed } from '@/app/actions';

export function RefreshButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-col items-end gap-1">
      <button
        className="btn-ghost text-sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setMsg(null);
            try {
              const r = await refreshFeed();
              setMsg(r.rateLimited ? 'Лимит ИИ, часть тем досчитается позже' : `Новых тем: ${r.topicsCreated}`);
            } catch {
              setMsg('Не получилось обновить, попробуй позже');
            }
          })
        }
      >
        {pending ? '⏳ Собираю…' : '🔄 Обновить ленту'}
      </button>
      {msg && <span className="text-xs text-zinc-400">{msg}</span>}
    </div>
  );
}
