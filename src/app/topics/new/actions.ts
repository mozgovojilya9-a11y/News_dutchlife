'use server';

import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { getProvider } from '@/lib/ai';
import { createCustomTopic } from '@/lib/topics/custom';
import { extractArticle } from '@/lib/topics/extract';

export async function addCustomTopic(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const r = await createCustomTopic(
    { db: getDb(), ai: getProvider(), extract: extractArticle },
    { url: String(form.get('url') ?? ''), note: String(form.get('note') ?? '') },
  );
  if (!r.ok) return { error: r.error };
  redirect(`/topics/${r.topicId}`);
}
