import type { Db } from '@/db/client';
import { scripts, topics } from '@/db/schema';
import { eq } from 'drizzle-orm';
import { parseScriptMarkup } from '@/lib/scripts/markup';
import { createScript } from '@/lib/scripts/queries';
import { getTopic } from '@/lib/topics/queries';
import { extractScript, pageTarget } from './prompt';

export { extractScript };

/** A short topic title from the user's question. */
export function titleFromQuestion(question: string): string {
  const line = question.replace(/\s+/g, ' ').trim();
  if (!line) return 'Идея от Лёвы';
  return line.length > 90 ? `${line.slice(0, 87).trimEnd()}…` : line;
}

export type SaveResult = { ok: true; scriptId: number } | { ok: false; error: string };

/**
 * Saves a script written in the chat. It goes to the topic that is open (or the open script's topic);
 * otherwise a new "own" topic is created from the user's question, marked as unverified.
 */
export async function saveChatScript(db: Db, o: { reply: string; path: string; question: string }): Promise<SaveResult> {
  const text = extractScript(o.reply);
  if (!text) return { ok: false, error: 'В этом ответе нет сценария' };

  let topicId: number | null = null;
  const target = pageTarget(o.path);
  if (target?.kind === 'topic') topicId = (await getTopic(db, target.id))?.id ?? null;
  if (target?.kind === 'script') {
    const [s] = await db.select({ topicId: scripts.topicId }).from(scripts).where(eq(scripts.id, target.id));
    topicId = s?.topicId ?? null;
  }

  let unverified = true;
  if (topicId !== null) {
    unverified = (await getTopic(db, topicId))?.unverified ?? true;
  } else {
    const doc = parseScriptMarkup(text, true);
    const [t] = await db
      .insert(topics)
      .values({
        titleRu: titleFromQuestion(o.question),
        summaryRu: doc.blocks.find((b) => b.kind === 'body')?.text.slice(0, 300) ?? '',
        category: 'news',
        score: 0,
        scoreReason: '',
        custom: true,
        unverified: true,
        authorNote: 'Сценарий из чата с Лёвой',
      })
      .returning({ id: topics.id });
    topicId = t.id;
  }

  const scriptId = await createScript(db, topicId, 'normal', parseScriptMarkup(text, unverified));
  return { ok: true, scriptId };
}
