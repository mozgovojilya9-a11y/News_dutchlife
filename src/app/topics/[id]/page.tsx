import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import { getTopic } from '@/lib/topics/queries';
import { listScriptsForTopic } from '@/lib/scripts/queries';
import { LENGTH_LABEL } from '@/lib/scripts/prompt';
import { CATEGORY_EMOJI, CATEGORY_LABEL, hostOf, safeHref } from '@/lib/ui/format';
import { STATUS_LABEL } from '@/lib/ui/status';
import { Generator } from './Generator';

export default function TopicPage({ params }: PageProps<'/topics/[id]'>) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-4 pb-24">
      <Link href="/" className="text-sm text-zinc-400">
        ← Лента
      </Link>
      <Suspense fallback={<p className="text-zinc-500">Загружаю…</p>}>
        <TopicView params={params} />
      </Suspense>
    </main>
  );
}

async function TopicView({ params }: { params: PageProps<'/topics/[id]'>['params'] }) {
  const { id } = await params;
  await io();
  const db = getDb();
  const topic = await getTopic(db, Number(id));
  if (!topic) notFound();
  const existing = await listScriptsForTopic(db, topic.id);

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
        <span>
          {CATEGORY_EMOJI[topic.category]} {CATEGORY_LABEL[topic.category]}
        </span>
        <span className="rounded-md bg-zinc-800 px-2 py-0.5">{topic.score}/10</span>
        {topic.serious && <span className="rounded-md bg-red-500/20 px-1.5 py-0.5 text-red-300">Серьёзная тема — без шуток</span>}
      </div>
      <h1 className="text-2xl leading-tight font-bold">{topic.titleRu}</h1>
      <p className="text-zinc-300">{topic.summaryRu}</p>
      {topic.trendRu && (
        <p className="self-start rounded-lg bg-orange-500/20 px-2.5 py-1 text-sm text-orange-200">📈 На волне: {topic.trendRu} — снимай, пока не остыло</p>
      )}
      {topic.angleRu && (
        <p className="rounded-xl bg-fuchsia-950/40 px-3 py-2 text-sm text-fuchsia-100/90">
          <span className="font-semibold">🎬 Идея подачи:</span> {topic.angleRu}
        </p>
      )}
      {topic.unverified && <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-sm text-amber-300">⚠️ Факты не проверены: тема со слов автора</p>}
      {topic.authorNote && <p className="text-sm text-zinc-400">📝 {topic.authorNote}</p>}
      {topic.sourceUrls.length > 0 && (
        <ul className="flex flex-col gap-1 text-sm">
          {topic.sourceUrls.map((u) => (
            <li key={u}>
              <a href={safeHref(u)} target="_blank" rel="noreferrer" className="text-fuchsia-400 hover:underline">
                {hostOf(u)} ↗
              </a>
            </li>
          ))}
        </ul>
      )}

      <Generator topicId={topic.id} />

      {existing.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-zinc-400">Уже написанные сценарии</h2>
          {existing.map((s) => (
            <Link key={s.id} href={`/scripts/${s.id}`} className="card flex justify-between text-sm">
              <span>{LENGTH_LABEL[s.length]}</span>
              <span className="text-zinc-400">{STATUS_LABEL[s.status]}</span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}
