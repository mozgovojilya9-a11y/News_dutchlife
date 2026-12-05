import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { rawItems, topics } from '@/db/schema';
import { runCollect } from '@/lib/collect/run';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import type { RawItemInput } from '@/lib/collect/fetch-feed';

const item = (n: number): RawItemInput => ({
  sourceId: 's', category: 'news', url: `https://x.test/${n}`, title: `Story ${n}`, excerpt: `ex ${n}`,
  publishedAt: new Date(Date.UTC(2026, 11, 1, 0, n)),
});
const fetchOf = (items: RawItemInput[]) => async () => ({ items, errors: [] });

function fakeAi(handler: (prompt: string, call: number) => unknown): AiProvider & { calls: number } {
  const ai = {
    name: 'gemini' as const,
    calls: 0,
    async json<T>(o: { prompt: string }) {
      ai.calls++;
      return handler(o.prompt, ai.calls) as T;
    },
    async *stream() {},
    async text() { return ''; },
  };
  return ai;
}
const idsIn = (prompt: string) => [...prompt.matchAll(/\[id:(\d+)\]/g)].map((m) => Number(m[1]));
const topicFor = (ids: number[]) => ({ itemIds: ids, titleRu: 'Т', summaryRu: 'С', category: 'news', score: 5, scoreReason: 'r', serious: false });

describe('runCollect', () => {
  it('creates topics and marks items processed', async () => {
    const db = await createTestDb();
    const ai = fakeAi((p) => ({ topics: [topicFor(idsIn(p).slice(0, 2))] }));
    const r = await runCollect({ db, ai, fetchAll: fetchOf([item(1), item(2), item(3)]), sources: [] });
    expect(r.inserted).toBe(3);
    expect(r.topicsCreated).toBe(1);
    const rows = await db.select().from(rawItems);
    expect(rows.every((x) => x.processed)).toBe(true);
    expect(rows.filter((x) => x.topicId !== null)).toHaveLength(2);
    const [t] = await db.select().from(topics);
    expect(t.sourceUrls).toHaveLength(2);
  });

  it('does not call the AI again for known items', async () => {
    const db = await createTestDb();
    const items = [item(1), item(2)];
    await runCollect({ db, ai: fakeAi((p) => ({ topics: [topicFor(idsIn(p))] })), fetchAll: fetchOf(items), sources: [] });
    const ai2 = fakeAi(() => ({ topics: [] }));
    const r = await runCollect({ db, ai: ai2, fetchAll: fetchOf(items), sources: [] });
    expect(r.inserted).toBe(0);
    expect(ai2.calls).toBe(0);
  });

  it('stops on rate limit and resumes next run', async () => {
    const db = await createTestDb();
    const items = Array.from({ length: 30 }, (_, i) => item(i + 1));
    const ai = fakeAi((p, call) => {
      if (call === 2) throw new RateLimitError('429');
      return { topics: [topicFor(idsIn(p))] };
    });
    const r = await runCollect({ db, ai, fetchAll: fetchOf(items), sources: [] });
    expect(r.rateLimited).toBe(true);
    let rows = await db.select().from(rawItems);
    expect(rows.filter((x) => x.processed)).toHaveLength(25);
    const r2 = await runCollect({ db, ai: fakeAi((p) => ({ topics: [topicFor(idsIn(p))] })), fetchAll: fetchOf([]), sources: [] });
    expect(r2.rateLimited).toBe(false);
    rows = await db.select().from(rawItems);
    expect(rows.filter((x) => x.processed)).toHaveLength(30);
  });

  it('leaves items unprocessed when the AI returns garbage', async () => {
    const db = await createTestDb();
    const r = await runCollect({ db, ai: fakeAi(() => 'garbage'), fetchAll: fetchOf([item(1)]), sources: [] });
    expect(r.topicsCreated).toBe(0);
    const rows = await db.select().from(rawItems);
    expect(rows[0].processed).toBe(false);
  });

  it('treats a thrown non-rate-limit error as a skipped batch', async () => {
    const db = await createTestDb();
    const ai = fakeAi(() => { throw new Error('boom'); });
    await expect(runCollect({ db, ai, fetchAll: fetchOf([item(1)]), sources: [] })).resolves.toMatchObject({ topicsCreated: 0 });
  });
});
