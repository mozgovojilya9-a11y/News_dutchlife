'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, useState, useTransition } from 'react';
import type { ScriptLength, ScriptStatus } from '@/db/schema';
import { formatScriptForCopy, parseHashtags } from '@/lib/scripts/markup';
import { safeHref } from '@/lib/ui/format';
import type { BlockKind, ScriptDoc } from '@/lib/scripts/types';
import { STATUS_LABEL } from '@/lib/ui/status';
import { regenerateBlock, removeScript, saveScript, setStatus } from './actions';

const KIND_LABEL: Record<BlockKind, string> = { hook: '🎣 Хук', body: '📖 Суть', punch: '😂 Панч', cta: '💬 Призыв' };

function Highlighted({ text }: { text: string }) {
  const parts = text.split(/(\[ВСТАВКА:[^\]]*\])/g);
  return (
    <p className="text-sm whitespace-pre-wrap text-zinc-300">
      {parts.map((p, i) =>
        p.startsWith('[ВСТАВКА:') ? (
          <mark key={i} className="rounded bg-fuchsia-500/20 px-1 text-fuchsia-300">
            {p}
          </mark>
        ) : (
          <Fragment key={i}>{p}</Fragment>
        ),
      )}
    </p>
  );
}

export function ScriptEditor(props: { id: number; topicId: number; length: ScriptLength; status: ScriptStatus; initial: ScriptDoc }) {
  const router = useRouter();
  const [doc, setDoc] = useState(props.initial);
  const [status, setStatusState] = useState(props.status);
  const [dirty, setDirty] = useState(false);
  const [busyBlock, setBusyBlock] = useState<number | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [saving, startSave] = useTransition();
  const [regenAll, setRegenAll] = useState(false);
  const [tagsRaw, setTagsRaw] = useState(props.initial.hashtags.join(' '));

  const update = (d: ScriptDoc) => {
    setDoc(d);
    setDirty(true);
  };
  const setBlock = (i: number, text: string) => update({ ...doc, blocks: doc.blocks.map((b, j) => (j === i ? { ...b, text } : b)) });

  async function regen(i: number) {
    setBusyBlock(i);
    setMsg(null);
    const r = await regenerateBlock(props.id, doc, i);
    setBusyBlock(null);
    if ('error' in r) setMsg(r.error);
    else setBlock(i, r.text);
  }

  async function regenerateAll() {
    setRegenAll(true);
    setMsg(null);
    const res = await fetch(`/api/topics/${props.topicId}/script`, { method: 'POST', body: JSON.stringify({ length: props.length }) });
    const text = await res.text();
    setRegenAll(false);
    const id = /<<<SCRIPT_ID:(\d+)>>>/.exec(text)?.[1];
    if (!res.ok || !id) setMsg(res.ok ? 'Не получилось, попробуй ещё раз' : text);
    else router.push(`/scripts/${id}`);
  }

  async function copy() {
    await navigator.clipboard.writeText(formatScriptForCopy(doc));
    setMsg('Скопировано ✅');
  }

  return (
    <div className="flex flex-col gap-4">
      {doc.unverified && <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-300">⚠️ Факты не проверены</p>}

      <div className="sticky top-0 z-10 -mx-4 flex flex-wrap gap-2 bg-[var(--background)]/95 px-4 py-2 backdrop-blur">
        <Link href={`/scripts/${props.id}/prompter`} className="btn-primary text-sm">
          🎥 Суфлёр
        </Link>
        <button className="btn-ghost text-sm" onClick={copy}>
          📋 Скопировать
        </button>
        <button className="btn-ghost text-sm" disabled={!dirty || saving} onClick={() => startSave(async () => { await saveScript(props.id, doc); setDirty(false); setMsg('Сохранено ✅'); })}>
          {saving ? 'Сохраняю…' : dirty ? '💾 Сохранить' : '💾 Сохранено'}
        </button>
        <select
          className="input w-auto py-1 text-sm"
          value={status}
          onChange={async (e) => {
            const s = e.target.value as ScriptStatus;
            setStatusState(s);
            await setStatus(props.id, s);
          }}
        >
          {(Object.keys(STATUS_LABEL) as ScriptStatus[]).map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      {msg && <p className="text-sm text-zinc-400">{msg}</p>}

      {doc.blocks.length === 0 && <p className="card text-zinc-400">Сценарий пустой — попробуй «Перегенерировать всё».</p>}
      {doc.blocks.map((b, i) => (
        <section key={i} className="card flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">
              {KIND_LABEL[b.kind]} <span className="text-xs font-normal text-zinc-500">{b.timing}</span>
            </h3>
            <button className="btn-ghost px-3 py-1 text-sm" disabled={busyBlock !== null} onClick={() => regen(i)} title="Переписать этот блок">
              {busyBlock === i ? '⏳' : '↻'}
            </button>
          </div>
          <Highlighted text={b.text} />
          <textarea
            className="input min-h-24 text-sm [field-sizing:content]"
            value={b.text}
            onChange={(e) => setBlock(i, e.target.value)}
          />
        </section>
      ))}

      <section className="card flex flex-col gap-2">
        <h3 className="font-semibold">📝 Подпись</h3>
        <textarea className="input text-sm [field-sizing:content]" value={doc.caption} onChange={(e) => update({ ...doc, caption: e.target.value })} />
        <h3 className="font-semibold">#️⃣ Хэштеги</h3>
        <input
          className="input text-sm"
          value={tagsRaw}
          onChange={(e) => {
            setTagsRaw(e.target.value);
            update({ ...doc, hashtags: parseHashtags(e.target.value) });
          }}
        />
      </section>

      {doc.sources.length > 0 && (
        <section className="card flex flex-col gap-1 text-sm">
          <h3 className="font-semibold">🔗 Источники</h3>
          {doc.sources.map((s, i) =>
            safeHref(s.url) ? (
              <a key={i} href={safeHref(s.url)} target="_blank" rel="noreferrer" className="text-fuchsia-400 hover:underline">
                {s.title} ↗
              </a>
            ) : (
              <span key={i} className="text-zinc-400">
                {s.title}
              </span>
            ),
          )}
        </section>
      )}

      <button className="btn-ghost" disabled={regenAll} onClick={regenerateAll}>
        {regenAll ? '⏳ Пишу новую версию…' : '🔁 Перегенерировать всё (новая версия)'}
      </button>
      <button
        className="self-center py-2 text-sm text-zinc-500 hover:text-red-400"
        onClick={async () => {
          if (!confirm('Удалить этот сценарий? Его нельзя будет вернуть.')) return;
          await removeScript(props.id);
          router.push('/scripts');
        }}
      >
        🗑 Удалить сценарий
      </button>
    </div>
  );
}
