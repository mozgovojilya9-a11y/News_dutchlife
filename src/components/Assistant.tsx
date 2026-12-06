'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import { extractScript } from '@/lib/assistant/prompt';
import { LionIcon } from './LionIcon';

const STORAGE_KEY = 'assistant:chat';
const loadChat = (): Msg[] => {
  if (typeof window === 'undefined') return [];
  try {
    const v = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') : [];
  } catch {
    return [];
  }
};

type Msg = { role: 'user' | 'assistant'; content: string; error?: boolean };

const HIDDEN = (path: string) => path === '/login' || path === '/install' || path.endsWith('/prompter');

function suggestionsFor(path: string): string[] {
  if (/^\/scripts\/\d+/.test(path))
    return ['Сделай хук цепляющим — дай 3 варианта', 'Где тут затянуто? Сократи до 30 секунд', 'Какие мемы вставить и где?', 'Придумай панч смешнее'];
  if (/^\/topics\/\d+/.test(path)) return ['Дай 3 разных подачи этой темы', 'Напиши сценарий на 60 секунд', 'Придумай 3 хука', 'Как это связать с жизнью в Нидерландах?'];
  return ['Топ-3 темы из ленты для ролика сегодня', 'Самая абсурдная новость недели?', 'Придумай идею для мем-ролика', 'Хочу ролик про жизнь в Нидерландах'];
}

/** Inline **bold** and [[тема:ID]] links, rendered as React elements (no HTML from the model). */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[\[тема:\d+\]\])/g).map((part, i) => {
    const ref = /^\[\[тема:(\d+)\]\]$/.exec(part);
    if (ref)
      return (
        <Link key={i} href={`/topics/${ref[1]}`} className="mx-0.5 inline-block rounded-md bg-fuchsia-900/60 px-1.5 py-0.5 text-xs font-medium text-fuchsia-200 no-underline hover:bg-fuchsia-800">
          открыть тему →
        </Link>
      );
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

/** Minimal markdown: headings, bullets and bold — enough for scripts and idea lists. */
function Rich({ text }: { text: string }) {
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        const h = /^#{1,4}\s+(.*)$/.exec(line);
        if (h) return <p key={i} className="pt-1 font-bold text-fuchsia-300">{inline(h[1])}</p>;
        const li = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line);
        if (li) return <p key={i} className="pl-4 -indent-3">• {inline(li[1])}</p>;
        if (!line.trim()) return <div key={i} className="h-1" />;
        return <p key={i}>{inline(line)}</p>;
      })}
    </div>
  );
}

function SendIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 19V5M5 12l7-7 7 7" />
    </svg>
  );
}

export function Assistant() {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>(loadChat);
  const [saving, setSaving] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const abort = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
    // Keep the chat between app restarts (last 30 messages, without errors).
    if (!busy) localStorage.setItem(STORAGE_KEY, JSON.stringify(msgs.filter((m) => !m.error).slice(-30)));
  }, [msgs, busy]);

  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  if (HIDDEN(path)) return null;

  async function saveScript(i: number) {
    const question = [...msgs.slice(0, i)].reverse().find((m) => m.role === 'user')?.content ?? '';
    setSaving(i);
    try {
      const res = await fetch('/api/assistant/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reply: msgs[i].content, path, question }),
      });
      const r = (await res.json()) as { ok: boolean; scriptId?: number; error?: string };
      if (r.ok && r.scriptId) {
        setOpen(false);
        router.push(`/scripts/${r.scriptId}`);
      } else alert(r.error ?? 'Не получилось сохранить');
    } catch {
      alert('Нет связи с сервером');
    } finally {
      setSaving(null);
    }
  }

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const history: Msg[] = [...msgs.filter((m) => !m.error), { role: 'user', content: q }];
    setMsgs([...history, { role: 'assistant', content: '' }]);
    setInput('');
    setBusy(true);
    const ctrl = new AbortController();
    abort.current = ctrl;
    const setLast = (content: string, error = false) =>
      setMsgs((m) => [...m.slice(0, -1), { role: 'assistant', content, error }]);
    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })), path }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        setLast(res.status === 401 ? 'Сессия закончилась — войди заново.' : (await res.text()) || 'Что-то пошло не так, попробуй ещё раз', true);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let acc = '';
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += decoder.decode(value, { stream: true });
        setLast(acc);
      }
      if (!acc.trim()) setLast('Лёва задумался и ничего не ответил. Спроси ещё раз.', true);
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setLast('Нет связи с сервером, попробуй ещё раз', true);
    } finally {
      setBusy(false);
      abort.current = null;
    }
  }

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="group fixed right-4 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex items-center gap-2 md:bottom-6"
          aria-label="Лёва — ИИ-помощник. Задай вопрос"
        >
          <span className="hidden rounded-full bg-zinc-900/95 px-3 py-1.5 text-sm text-zinc-200 shadow-lg ring-1 ring-zinc-700 group-hover:block">Задай вопрос</span>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-zinc-900 shadow-xl ring-2 ring-fuchsia-500/70 transition-transform group-hover:scale-110 group-active:scale-95">
            <LionIcon className="h-14 w-14" />
          </span>
        </button>
      )}

      {open && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex h-[85dvh] flex-col rounded-t-3xl border border-zinc-800 bg-zinc-950 shadow-2xl md:inset-x-auto md:right-6 md:bottom-6 md:h-[640px] md:max-h-[calc(100dvh-3rem)] md:w-[420px] md:rounded-3xl">
          <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-3">
            <LionIcon className="h-10 w-10" />
            <div className="flex-1">
              <div className="font-semibold">Лёва</div>
              <div className="text-xs text-zinc-400">{busy ? 'пишет…' : 'ИИ-помощник по сценариям'}</div>
            </div>
            {msgs.length > 0 && (
              <button
                onClick={() => {
                  abort.current?.abort();
                  setMsgs([]);
                }}
                className="rounded-lg px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800"
              >
                Новый чат
              </button>
            )}
            <button onClick={() => setOpen(false)} className="rounded-lg px-2 py-1 text-lg text-zinc-400 hover:bg-zinc-800" aria-label="Закрыть">
              ✕
            </button>
          </div>

          <div ref={list} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[15px] leading-relaxed">
            {msgs.length === 0 ? (
              <div className="flex flex-col items-center gap-3 pt-4 text-center">
                <LionIcon className="h-24 w-24" />
                <p className="font-semibold">Привет! Я Лёва 🦁</p>
                <p className="max-w-xs text-sm text-zinc-400">
                  Задай вопрос или опиши ситуацию — подскажу идею, помогу выбрать тему и напишу сценарий.
                  {/^\/(topics|scripts)\/\d+/.test(path) && ' Я вижу, что у тебя сейчас открыто.'}
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  {suggestionsFor(path).map((s) => (
                    <button key={s} onClick={() => send(s)} className="rounded-full border border-zinc-700 px-3 py-1.5 text-sm text-zinc-200 hover:border-fuchsia-500">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              msgs.map((m, i) =>
                m.role === 'user' ? (
                  <div key={i} className="ml-10 rounded-2xl rounded-br-md bg-fuchsia-700 px-3.5 py-2 whitespace-pre-wrap text-white">
                    {m.content}
                  </div>
                ) : (
                  <div key={i} className="mr-6">
                    <div className={`rounded-2xl rounded-bl-md px-3.5 py-2 ${m.error ? 'bg-red-950/60 text-red-200' : 'bg-zinc-900 text-zinc-100'}`}>
                      {m.content ? <Rich text={m.content} /> : <span className="inline-block animate-pulse text-zinc-500">Лёва думает…</span>}
                    </div>
                    {m.content && !m.error && !(busy && i === msgs.length - 1) && (
                      <div className="mt-1 ml-1 flex flex-wrap items-center gap-3">
                        {extractScript(m.content) && (
                          <button
                            onClick={() => saveScript(i)}
                            disabled={saving !== null}
                            className="rounded-full bg-fuchsia-700 px-3 py-1 text-xs font-medium text-white hover:bg-fuchsia-600 disabled:opacity-50"
                          >
                            {saving === i ? 'Сохраняю…' : '💾 Сохранить как сценарий'}
                          </button>
                        )}
                        <button
                          onClick={() => {
                            navigator.clipboard.writeText(m.content.replace(/\[\[тема:\d+\]\]/g, ''));
                            setCopied(i);
                            setTimeout(() => setCopied(null), 1500);
                          }}
                          className="text-xs text-zinc-500 hover:text-zinc-300"
                        >
                          {copied === i ? '✓ Скопировано' : 'Копировать'}
                        </button>
                      </div>
                    )}
                  </div>
                ),
              )
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-end gap-2 border-t border-zinc-800 p-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          >
            <textarea
              ref={field}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              rows={1}
              placeholder="Задайте вопрос…"
              className="input max-h-36 min-h-11 flex-1 resize-none [field-sizing:content]"
            />
            {busy ? (
              <button type="button" onClick={() => abort.current?.abort()} className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-800 hover:bg-zinc-700" aria-label="Остановить">
                <span className="h-3.5 w-3.5 rounded-sm bg-zinc-200" />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} className="flex h-11 w-11 items-center justify-center rounded-full bg-fuchsia-600 text-white hover:bg-fuchsia-500 disabled:opacity-40" aria-label="Отправить">
                <SendIcon />
              </button>
            )}
          </form>
        </div>
      )}
    </>
  );
}
