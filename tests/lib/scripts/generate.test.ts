import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { topics, scripts } from '@/db/schema';
import { generateScriptResponse, SCRIPT_ID_RE } from '@/lib/scripts/generate';
import { RateLimitError, type AiProvider } from '@/lib/ai';

const MARKUP = ['## ХУК | 0–3 с\nКот стал мэром.', '\n## СУТЬ | 3–40 с\nДа, реально.', '\n## ХЭШТЕГИ\n#кот'];

function aiStreaming(chunks: string[], failAt?: { index: number; error: Error }): AiProvider {
  return {
    name: 'gemini',
    async json<T>() { return {} as T; },
    async text() { return ''; },
    async *stream() {
      for (let i = 0; i < chunks.length; i++) {
        if (failAt && failAt.index === i) throw failAt.error;
        yield chunks[i];
      }
      if (failAt && failAt.index >= chunks.length) throw failAt.error;
    },
  };
}

async function seed() {
  const db = await createTestDb();
  const [t] = await db.insert(topics).values({ titleRu: 'Кот', summaryRu: 's', category: 'news', score: 5, scoreReason: '', sourceUrls: [] }).returning();
  return { db, topicId: t.id };
}
const deps = (db: Awaited<ReturnType<typeof createTestDb>>, ai: AiProvider) => ({ db, ai, extract: async () => null, style: { about: '', examples: '' } });

describe('generateScriptResponse', () => {
  it('streams the text and saves the parsed script', async () => {
    const { db, topicId } = await seed();
    const res = await generateScriptResponse(deps(db, aiStreaming(MARKUP)), topicId, 'normal');
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toContain('Кот стал мэром.');
    const id = Number(SCRIPT_ID_RE.exec(body)?.[1]);
    const [s] = await db.select().from(scripts);
    expect(s.id).toBe(id);
    expect(s.doc.blocks.map((b) => b.kind)).toEqual(['hook', 'body']);
    expect(s.doc.hashtags).toEqual(['#кот']);
    expect(s.length).toBe('normal');
  });
  it('returns 429 when rate limited before the first chunk', async () => {
    const { db, topicId } = await seed();
    const res = await generateScriptResponse(deps(db, aiStreaming(MARKUP, { index: 0, error: new RateLimitError() })), topicId, 'normal');
    expect(res.status).toBe(429);
    expect(await res.text()).toBe('Лимит бесплатного ИИ исчерпан, попробуй через минуту');
    expect(await db.select().from(scripts)).toHaveLength(0);
  });
  it('saves what arrived when the stream breaks midway', async () => {
    const { db, topicId } = await seed();
    const res = await generateScriptResponse(deps(db, aiStreaming(MARKUP, { index: 2, error: new Error('net') })), topicId, 'short');
    const body = await res.text();
    expect(body).toMatch(SCRIPT_ID_RE);
    const [s] = await db.select().from(scripts);
    expect(s.doc.blocks).toHaveLength(2);
  });
  it('returns 404 for a missing topic', async () => {
    const { db } = await seed();
    expect((await generateScriptResponse(deps(db, aiStreaming(MARKUP)), 999, 'normal')).status).toBe(404);
  });
  it('marks scripts of unverified topics', async () => {
    const db = await createTestDb();
    const [t] = await db.insert(topics).values({ titleRu: 'К', summaryRu: 's', category: 'news', score: 5, scoreReason: '', sourceUrls: [], unverified: true }).returning();
    await (await generateScriptResponse(deps(db, aiStreaming(MARKUP)), t.id, 'normal')).text();
    const [s] = await db.select().from(scripts);
    expect(s.doc.unverified).toBe(true);
  });
});
