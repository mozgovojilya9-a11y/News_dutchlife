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

  it('waits out a short rate limit and carries on', async () => {
    const db = await createTestDb();
    const items = Array.from({ length: 30 }, (_, i) => item(i + 1));
    const ai = fakeAi((p, call) => {
      if (call === 2) throw new RateLimitError('429');
      return { topics: [topicFor(idsIn(p))] };
    });
    const waits: number[] = [];
    const r = await runCollect({ db, ai, fetchAll: fetchOf(items), sources: [] }, { rateLimitWaitMs: 5, sleep: async (ms) => void waits.push(ms) });
    expect(r.rateLimited).toBe(false);
    expect(waits).toEqual([5]);
    expect((await db.select().from(rawItems)).every((x) => x.processed)).toBe(true);
  });

  it('stops when the limit does not clear and resumes next run', async () => {
    const db = await createTestDb();
    const items = Array.from({ length: 30 }, (_, i) => item(i + 1));
    const ai = fakeAi((p, call) => {
      if (call >= 2) throw new RateLimitError('429');
      return { topics: [topicFor(idsIn(p))] };
    });
    const r = await runCollect({ db, ai, fetchAll: fetchOf(items), sources: [] }, { rateLimitWaitMs: 1, sleep: async () => {} });
    expect(r.rateLimited).toBe(true);
    let rows = await db.select().from(rawItems);
    expect(rows.filter((x) => x.processed)).toHaveLength(20);
    const r2 = await runCollect({ db, ai: fakeAi((p) => ({ topics: [topicFor(idsIn(p))] })), fetchAll: fetchOf([]), sources: [] });
    expect(r2.rateLimited).toBe(false);
    rows = await db.select().from(rawItems);
    expect(rows.filter((x) => x.processed)).toHaveLength(30);
  });

  it('gives the AI the most promising items first and stops when out of time', async () => {
    const db = await createTestDb();
    const items: RawItemInput[] = [
      ...Array.from({ length: 25 }, (_, i) => ({ ...item(i + 1), sourceId: 'bbc_world', title: `Budget talk number ${i}` })),
      { ...item(40), sourceId: 'boredpanda', title: 'Cat elected mayor' },
      { ...item(41), sourceId: 'gtrends_nl', title: 'sinterklaas', excerpt: 'Поисков: 500K+.' },
      { ...item(42), sourceId: 'bbc_world', title: 'Sinterklaas arrives by helicopter' },
    ];
    const prompts: string[] = [];
    let t = 0;
    const ai = fakeAi((p) => {
      prompts.push(p);
      t += 1000;
      return { topics: [] };
    });
    const r = await runCollect({ db, ai, fetchAll: fetchOf(items), sources: [] }, { budgetMs: 500, now: () => t });
    expect(ai.calls).toBe(1);
    expect(r.trends).toBe(1);
    expect(prompts[0]).toContain('Сейчас ищут в Google');
    expect(prompts[0]).toContain('- sinterklaas — 500K');
    expect(prompts[0]).toContain('[📈 тренд: sinterklaas] Sinterklaas arrives by helicopter');
    expect(prompts[0]).toContain('Cat elected mayor');
  });

  it('drops items too old for TikTok without asking the AI', async () => {
    const db = await createTestDb();
    await db.insert(rawItems).values({ ...item(1), fetchedAt: new Date(Date.now() - 3 * 86_400_000) });
    const ai = fakeAi(() => ({ topics: [] }));
    await runCollect({ db, ai, fetchAll: fetchOf([]), sources: [] });
    expect(ai.calls).toBe(0);
    expect((await db.select().from(rawItems))[0].processed).toBe(true);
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
