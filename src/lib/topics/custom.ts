import { z } from 'zod';
import type { Db } from '@/db/client';
import { topics } from '@/db/schema';
import type { AiProvider } from '@/lib/ai';
import { clampScore, EDITOR_ROLE, SCORING_RULES, TOPIC_SCHEMA } from '@/lib/collect/curate';
import type { extractArticle } from './extract';

export const ERR_EMPTY = 'Вставь ссылку или опиши тему';
export const ERR_UNREADABLE = 'Не получилось прочитать ссылку — опиши, что там происходит';
export const ERR_AI = 'ИИ не смог разобрать тему, попробуй ещё раз';

const replySchema = z.object({
  titleRu: z.string().trim().min(1),
  summaryRu: z.string().trim().min(1),
  category: z.enum(['news', 'memes', 'trends']),
  score: z.number(),
  scoreReason: z.string().default(''),
  angleRu: z.string().trim().default(''),
  serious: z.boolean().default(false),
});

export type CustomTopicResult = { ok: true; topicId: number } | { ok: false; error: string };

export async function createCustomTopic(
  deps: { db: Db; ai: AiProvider; extract: typeof extractArticle },
  input: { url?: string; note?: string },
): Promise<CustomTopicResult> {
  const url = input.url?.trim() || undefined;
  const note = input.note?.trim() || undefined;
  if (!url && !note) return { ok: false, error: ERR_EMPTY };

  const article = url ? await deps.extract(url) : null;
  if (url && !article && !note) return { ok: false, error: ERR_UNREADABLE };

  const parts: string[] = [];
  if (article) parts.push(`Статья${article.title ? ` «${article.title}»` : ''}:\n${article.text}`);
  if (note) parts.push(`Со слов автора: ${note}`);
  const contextText = parts.join('\n\n');

  const system = [
    EDITOR_ROLE,
    'Автор принёс свою тему. Напиши titleRu (до 90 символов) и summaryRu (2–3 предложения) только по материалам ниже, выбери category и оцени тему.',
    SCORING_RULES,
  ].join('\n\n');

  let reply: unknown;
  try {
    reply = await deps.ai.json({ system, prompt: contextText, schema: TOPIC_SCHEMA });
  } catch {
    return { ok: false, error: ERR_AI };
  }
  const parsed = replySchema.safeParse(reply);
  if (!parsed.success) return { ok: false, error: ERR_AI };

  const [row] = await deps.db
    .insert(topics)
    .values({
      ...parsed.data,
      score: clampScore(parsed.data.score),
      sourceUrls: url ? [url] : [],
      custom: true,
      authorNote: note ?? null,
      contextText,
      unverified: !article,
    })
    .returning({ id: topics.id });
  return { ok: true, topicId: row.id };
}
