import Link from 'next/link';
import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import type { Category } from '@/db/schema';
import { listFeedTopics } from '@/lib/topics/queries';
import { TopicCard } from '@/components/TopicCard';
import { RefreshButton } from '@/components/RefreshButton';

const TABS: { cat?: Category; label: string }[] = [
  { label: 'Все' },
  { cat: 'news', label: 'Новости' },
  { cat: 'memes', label: 'Мемы' },
  { cat: 'trends', label: 'Тренды' },
];

function href(cat: Category | undefined, serious: boolean) {
  const p = new URLSearchParams();
  if (cat) p.set('cat', cat);
  if (serious) p.set('serious', '1');
  const q = p.toString();
  return q ? `/?${q}` : '/';
}

export default function FeedPage({ searchParams }: PageProps<'/'>) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pt-4 pb-24">
      <header className="flex items-start justify-between gap-3">
        <h1 className="text-2xl font-bold">🔥 Темы</h1>
        <RefreshButton />
      </header>
      <Suspense fallback={<p className="text-center text-zinc-500">Загружаю…</p>}>
        <Feed searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Feed({ searchParams }: { searchParams: PageProps<'/'>['searchParams'] }) {
  const sp = await searchParams;
  await io();
  const now = new Date();
  const cat = (['news', 'memes', 'trends'] as const).find((c) => c === sp.cat);
  const serious = sp.serious === '1';
  const topics = await listFeedTopics(getDb(), { category: cat, showSerious: serious, now });

  return (
    <>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <Link
            key={t.label}
            href={href(t.cat, serious)}
            className={`shrink-0 rounded-full px-3 py-1 text-sm ${t.cat === cat ? 'bg-fuchsia-600 text-white' : 'bg-zinc-800 text-zinc-300'}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      <div className="flex items-center justify-between gap-2">
        <Link href={href(cat, !serious)} className="flex items-center gap-2 text-sm text-zinc-400">
          <span className={`inline-block h-5 w-9 rounded-full p-0.5 transition ${serious ? 'bg-fuchsia-600' : 'bg-zinc-700'}`}>
            <span className={`block h-4 w-4 rounded-full bg-white transition ${serious ? 'translate-x-4' : ''}`} />
          </span>
          Показать серьёзные
        </Link>
        <Link href="/topics/new" className="btn-primary text-sm">
          + Своя тема
        </Link>
      </div>

      {topics.length === 0 ? (
        <p className="card text-center text-zinc-400">Тем пока нет — нажми «Обновить ленту»</p>
      ) : (
        <div className="flex flex-col gap-3">
          {topics.map((t) => (
            <TopicCard key={t.id} topic={t} now={now} />
          ))}
        </div>
      )}
    </>
  );
}
