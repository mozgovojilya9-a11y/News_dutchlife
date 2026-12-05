import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import { getScript } from '@/lib/scripts/queries';
import { LENGTH_LABEL } from '@/lib/scripts/prompt';
import { ScriptEditor } from './ScriptEditor';

export default function ScriptPage({ params }: PageProps<'/scripts/[id]'>) {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 px-4 pt-4 pb-24">
      <Suspense fallback={<p className="text-zinc-500">Загружаю…</p>}>
        <ScriptView params={params} />
      </Suspense>
    </main>
  );
}

async function ScriptView({ params }: { params: PageProps<'/scripts/[id]'>['params'] }) {
  const { id } = await params;
  await io();
  const script = await getScript(getDb(), Number(id));
  if (!script) notFound();
  return (
    <>
      <Link href={`/topics/${script.topic.id}`} className="text-sm text-zinc-400">
        ← Тема
      </Link>
      <h1 className="text-xl leading-tight font-bold">{script.topic.titleRu}</h1>
      <p className="text-xs text-zinc-500">{LENGTH_LABEL[script.length]}</p>
      <ScriptEditor id={script.id} topicId={script.topic.id} length={script.length} status={script.status} initial={script.doc} />
    </>
  );
}
