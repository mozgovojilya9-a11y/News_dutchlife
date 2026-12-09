import { and, eq, gte, inArray, like, lt } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { rawItems, topics } from '@/db/schema';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import { buildCurationPrompt, CURATION_SCHEMA, isCurationReply, parseCuration } from './curate';
import type { fetchAll as FetchAll } from './fetch-feed';
import { rankByHype, trendsFrom } from './trends';
import type { SourceDef } from './types';

/** Items the AI reads per run, chosen by the trend radar out of everything fresh. */
export const MAX_PER_RUN = 100;
const BATCH = 20;
/** Unprocessed items older than this are stale for TikTok: dropped without asking the AI. */
const STALE_MS = 48 * 3600 * 1000;
/** Search trends stay relevant for a day. */
const TRENDS_MS = 24 * 3600 * 1000;

export type CollectOptions = {
  /** Stop starting new AI batches after this many ms, to finish inside the function's time limit. */
  budgetMs?: number;
  /** How long to wait after a rate limit before trying the batch once more. */
  rateLimitWaitMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
};

export type CollectReport = {
  fetched: number;
  inserted: number;
  topicsCreated: number;
  rateLimited: boolean;
  /** Search trends the radar knew about in this run. */
  trends: number;
  errors: { sourceId: string; message: string }[];
};

export async function runCollect(
  deps: { db: Db; ai: AiProvider; fetchAll: typeof FetchAll; sources: SourceDef[] },
  o: CollectOptions = {},
): Promise<CollectReport> {
  const { db, ai } = deps;
  const clock = o.now ?? Date.now;
  const sleep = o.sleep ?? ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const started = clock();
  const budget = o.budgetMs ?? Infinity;
  const waitMs = o.rateLimitWaitMs ?? 25_000;
  const { items, errors } = await deps.fetchAll(deps.sources);
  const report: CollectReport = { fetched: items.length, inserted: 0, topicsCreated: 0, rateLimited: false, trends: 0, errors: [...errors] };

  if (items.length) {
    const inserted = await db.insert(rawItems).values(items).onConflictDoNothing().returning({ id: rawItems.id });
    report.inserted = inserted.length;
  }

  const nowDate = new Date(started);
  const staleBefore = new Date(started - STALE_MS);
  await db.update(rawItems).set({ processed: true }).where(and(eq(rawItems.processed, false), lt(rawItems.fetchedAt, staleBefore)));

  const fresh = await db.select().from(rawItems).where(eq(rawItems.processed, false)).limit(1000);
  // Trends known from earlier runs count too: Google Trends items are stored once and then reused.
  const knownTrends = await db
    .select()
    .from(rawItems)
    .where(and(like(rawItems.sourceId, 'gtrends_%'), gte(rawItems.fetchedAt, new Date(started - TRENDS_MS))));
  const trends = trendsFrom([...knownTrends, ...fresh.filter((i) => i.sourceId.startsWith('gtrends_'))]);
  report.trends = trends.length;
  const pending = rankByHype(fresh, trends, nowDate).slice(0, MAX_PER_RUN);

  for (let i = 0; i < pending.length; i += BATCH) {
    const batch = pending.slice(i, i + BATCH);
    if (clock() - started > budget) break;
    let reply: unknown;
    try {
      const ask = () => ai.json({ ...buildCurationPrompt(batch, trends), schema: CURATION_SCHEMA });
      try {
        reply = await ask();
      } catch (e) {
        // A per-minute limit clears quickly: wait once and retry rather than give up the run.
        if (!(e instanceof RateLimitError) || clock() - started + waitMs > budget) throw e;
        await sleep(waitMs);
        reply = await ask();
      }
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
          trendRu: t.trendRu,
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
