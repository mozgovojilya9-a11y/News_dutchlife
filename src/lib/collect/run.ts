import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { rawItems, topics } from '@/db/schema';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import { buildCurationPrompt, CURATION_SCHEMA, isCurationReply, parseCuration } from './curate';
import type { fetchAll as FetchAll } from './fetch-feed';
import type { SourceDef } from './types';

const MAX_PER_RUN = 60;
const BATCH = 25;

export type CollectReport = {
  fetched: number;
  inserted: number;
  topicsCreated: number;
  rateLimited: boolean;
  errors: { sourceId: string; message: string }[];
};

export async function runCollect(deps: { db: Db; ai: AiProvider; fetchAll: typeof FetchAll; sources: SourceDef[] }): Promise<CollectReport> {
  const { db, ai } = deps;
  const { items, errors } = await deps.fetchAll(deps.sources);
  const report: CollectReport = { fetched: items.length, inserted: 0, topicsCreated: 0, rateLimited: false, errors: [...errors] };

  if (items.length) {
    const inserted = await db.insert(rawItems).values(items).onConflictDoNothing().returning({ id: rawItems.id });
    report.inserted = inserted.length;
  }

  const pending = await db
    .select()
    .from(rawItems)
    .where(eq(rawItems.processed, false))
    .orderBy(sql`${rawItems.publishedAt} desc nulls last`, desc(rawItems.fetchedAt))
    .limit(MAX_PER_RUN);

  for (let i = 0; i < pending.length; i += BATCH) {
    const batch = pending.slice(i, i + BATCH);
    let reply: unknown;
    try {
      reply = await ai.json({ ...buildCurationPrompt(batch), schema: CURATION_SCHEMA });
    } catch (e) {
      if (e instanceof RateLimitError) {
        report.rateLimited = true;
        break;
      }
      report.errors.push({ sourceId: 'ai', message: e instanceof Error ? e.message : String(e) });
      continue;
    }
    if (!isCurationReply(reply)) {
      report.errors.push({ sourceId: 'ai', message: 'Invalid AI reply' });
      continue;
    }
    const byId = new Map(batch.map((b) => [b.id, b]));
    const curated = parseCuration(reply, new Set(byId.keys()));
    for (const t of curated) {
      const [row] = await db
        .insert(topics)
        .values({
          titleRu: t.titleRu,
          summaryRu: t.summaryRu,
          category: t.category,
          score: t.score,
          scoreReason: t.scoreReason,
          angleRu: t.angleRu,
          serious: t.serious,
          sourceUrls: t.itemIds.map((id) => byId.get(id)!.url),
        })
        .returning({ id: topics.id });
      await db.update(rawItems).set({ topicId: row.id }).where(inArray(rawItems.id, t.itemIds));
      report.topicsCreated++;
    }
    await db
      .update(rawItems)
      .set({ processed: true })
      .where(and(inArray(rawItems.id, batch.map((b) => b.id)), eq(rawItems.processed, false)));
  }
  return report;
}
