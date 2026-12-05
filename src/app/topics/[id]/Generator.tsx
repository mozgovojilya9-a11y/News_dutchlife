'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { ScriptLength } from '@/db/schema';
import { LENGTH_LABEL } from '@/lib/scripts/prompt';

const SCRIPT_ID_RE = /<<<SCRIPT_ID:(\d+)>>>/;

export function Generator({ topicId }: { topicId: number }) {
  const router = useRouter();
  const [length, setLength] = useState<ScriptLength>('normal');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function generate() {
    setBusy(true);
    setError(null);
    setText('');
    try {
      const res = await fetch(`/api/topics/${topicId}/script`, { method: 'POST', body: JSON.stringify({ length }) });
      if (!res.ok || !res.body) {
        setError(await res.text());
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let all = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        all += decoder.decode(value, { stream: true });
        setText(all.replace(SCRIPT_ID_RE, ''));
      }
      const id = SCRIPT_ID_RE.exec(all)?.[1];
      if (id) router.push(`/scripts/${id}`);
      else setError('Сценарий не сохранился, попробуй ещё раз');
    } catch {
      setError('Связь оборвалась, попробуй ещё раз');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(LENGTH_LABEL) as ScriptLength[]).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLength(l)}
            disabled={busy}
            className={`rounded-xl px-2 py-2 text-xs ${length === l ? 'bg-fuchsia-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}
          >
            {LENGTH_LABEL[l]}
          </button>
        ))}
      </div>
      <button className="btn-primary" onClick={generate} disabled={busy}>
        {busy ? '✍️ Пишу сценарий…' : '✍️ Написать сценарий'}
      </button>
      {error && <p className="text-sm text-red-400">{error}</p>}
      {text && <pre className="card font-sans text-sm whitespace-pre-wrap text-zinc-200">{text}</pre>}
    </section>
  );
}
