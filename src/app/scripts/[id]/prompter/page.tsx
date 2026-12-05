import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { io } from 'next/cache';
import { getDb } from '@/db/client';
import { toPrompterText } from '@/lib/prompter/strip';
import { getScript } from '@/lib/scripts/queries';
import { Prompter } from './Prompter';

export default function PrompterPage({ params }: PageProps<'/scripts/[id]/prompter'>) {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-black" />}>
      <PrompterView params={params} />
    </Suspense>
  );
}

async function PrompterView({ params }: { params: PageProps<'/scripts/[id]/prompter'>['params'] }) {
  const { id } = await params;
  await io();
  const script = await getScript(getDb(), Number(id));
  if (!script) notFound();
  return <Prompter id={script.id} paragraphs={toPrompterText(script.doc)} />;
}
