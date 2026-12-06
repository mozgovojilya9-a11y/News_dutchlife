'use server';

import { revalidatePath } from 'next/cache';
import { getDb } from '@/db/client';
import type { ScriptStatus } from '@/db/schema';
import { getProvider, RateLimitError } from '@/lib/ai';
import { buildTopicContext, rawExcerptsFor } from '@/lib/scripts/context';
import { RATE_LIMIT_MSG } from '@/lib/scripts/generate';
import { cleanBlockReply } from '@/lib/scripts/markup';
import { buildBlockRegenPrompt } from '@/lib/scripts/prompt';
import { deleteScript, getScript, updateScript } from '@/lib/scripts/queries';
import type { ScriptDoc } from '@/lib/scripts/types';
import { extractArticle } from '@/lib/topics/extract';
import { getProviderName, getStyle } from '@/lib/settings/queries';

export async function saveScript(id: number, doc: ScriptDoc): Promise<void> {
  await updateScript(getDb(), id, { doc });
  revalidatePath('/scripts');
}

export async function setStatus(id: number, status: ScriptStatus): Promise<void> {
  await updateScript(getDb(), id, { status });
  revalidatePath('/scripts');
}

export async function removeScript(id: number): Promise<void> {
  await deleteScript(getDb(), id);
  revalidatePath('/scripts');
}

export async function regenerateBlock(id: number, doc: ScriptDoc, index: number): Promise<{ text: string } | { error: string }> {
  const db = getDb();
  const script = await getScript(db, id);
  if (!script || !doc.blocks[index]) return { error: 'Сценарий не найден' };
  const context = await buildTopicContext(script.topic, await rawExcerptsFor(db, script.topic.id), extractArticle);
  try {
    const ai = getProvider(await getProviderName(db));
    const raw = await ai.text(buildBlockRegenPrompt({ doc, index, topic: script.topic, context, style: await getStyle(db) }));
    const text = cleanBlockReply(raw);
    return text ? { text } : { error: 'ИИ вернул пустой ответ, попробуй ещё раз' };
  } catch (e) {
    return { error: e instanceof RateLimitError ? RATE_LIMIT_MSG : 'ИИ не ответил, попробуй ещё раз' };
  }
}
