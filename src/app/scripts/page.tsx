import Link from 'next/link';
import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import type { ScriptStatus } from '@/db/schema';
import { listScripts } from '@/lib/scripts/queries';
import { LENGTH_LABEL } from '@/lib/scripts/prompt';
import { STATUS_LABEL } from '@/lib/ui/status';
import { timeAgo } from '@/lib/ui/format';

export default function ScriptsPage({ searchParams }: PageProps<'/scripts'>) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-4 pb-24">
      <h1 className="text-2xl font-bold">🎬 Сценарии</h1>
      <Suspense fallback={<p className="text-zinc-500">Загружаю…</p>}>
        <List searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function List({ searchParams }: { searchParams: PageProps<'/scripts'>['searchParams'] }) {
  const sp = await searchParams;
  await io();
  const now = new Date();
  const status = (Object.keys(STATUS_LABEL) as ScriptStatus[]).find((s) => s === sp.status);
  const all = await listScripts(getDb());
  const scripts = status ? all.filter((s) => s.status === status) : all;
  const tabs: { s?: ScriptStatus; label: string }[] = [{ label: 'Все' }, ...(Object.keys(STATUS_LABEL) as ScriptStatus[]).map((s) => ({ s, label: STATUS_LABEL[s] }))];

  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.s ? `/scripts?status=${t.s}` : '/scripts'}
            className={`shrink-0 rounded-full px-3 py-1 text-sm ${t.s === status ? 'bg-fuchsia-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {scripts.length === 0 ? (
        <p className="card text-center text-zinc-400">Сценариев пока нет — выбери тему в ленте и нажми «Написать сценарий»</p>
      ) : (
        scripts.map((s) => (
          <Link key={s.id} href={`/scripts/${s.id}`} className="card flex flex-col gap-1">
            <span className="font-semibold">{s.topicTitle}</span>
            <span className="flex gap-3 text-xs text-zinc-400">
              <span>{STATUS_LABEL[s.status]}</span>
              <span>{LENGTH_LABEL[s.length]}</span>
              <span>{timeAgo(s.updatedAt, now)}</span>
            </span>
          </Link>
        ))
      )}
    </>
  );
}
