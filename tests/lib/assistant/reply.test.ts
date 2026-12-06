import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { scripts, topics } from '@/db/schema';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import { assistantResponse, loadAssistantContext } from '@/lib/assistant/reply';

function ai(chunks: string[], error?: Error): AiProvider {
  return {
    name: 'gemini',
    async json<T>() {
      return {} as T;
    },
    async text() {
      return '';
    },
    async *stream() {
      if (error) throw error;
      yield* chunks;
    },
  };
}

const style = { about: '', examples: '' };
const ctx = { page: null, feed: [], style };

describe('assistantResponse', () => {
  it('streams the reply', async () => {
    const res = await assistantResponse(ai(['При', 'вет']), [{ role: 'user', content: 'хай' }], ctx);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('Привет');
  });
  it('returns 429 on rate limit', async () => {
    const res = await assistantResponse(ai([], new RateLimitError()), [{ role: 'user', content: 'хай' }], ctx);
    expect(res.status).toBe(429);
  });
  it('returns 502 on other errors', async () => {
    const res = await assistantResponse(ai([], new Error('boom')), [{ role: 'user', content: 'хай' }], ctx);
    expect(res.status).toBe(502);
  });
});

describe('loadAssistantContext', () => {
  it('describes the open script and lists the feed without serious topics', async () => {
    const db = await createTestDb();
    const [t] = await db
      .insert(topics)
      .values({ titleRu: 'Кот стал мэром', summaryRu: 'Правда', category: 'memes', score: 9, scoreReason: '', sourceUrls: ['https://a.com'] })
      .returning();
    await db.insert(topics).values({ titleRu: 'Теракт', summaryRu: 's', category: 'news', score: 8, scoreReason: '', sourceUrls: [], serious: true });
    const [s] = await db
      .insert(scripts)
      .values({ topicId: t.id, length: 'normal', doc: { blocks: [{ kind: 'hook', timing: '0–3 с', text: 'Мяу!' }], caption: '', hashtags: [], sources: [], unverified: false } })
      .returning();

    const c = await loadAssistantContext(db, `/scripts/${s.id}`, style);
    expect(c.page).toContain('Тема: Кот стал мэром');
    expect(c.page).toContain('## ХУК | 0–3 с\nМяу!');
    expect(c.feed.map((f) => f.title)).toEqual(['Кот стал мэром']);

    const home = await loadAssistantContext(db, '/', style);
    expect(home.page).toBeNull();
  });
});

describe('loadAssistantContext sources', () => {
  it('includes what the sources say for the open topic', async () => {
    const db = await createTestDb();
    const { rawItems } = await import('@/db/schema');
    const [t] = await db.insert(topics).values({ titleRu: 'Хуанг', summaryRu: 's', category: 'news', score: 9, scoreReason: '', sourceUrls: [] }).returning();
    await db.insert(rawItems).values({ sourceId: 'x', category: 'news', url: 'https://a.com/1', title: 'Huang said', excerpt: 'I don’t know 260 times', topicId: t.id });
    const c = await loadAssistantContext(db, `/topics/${t.id}`, style);
    expect(c.page).toContain('Что пишут источники');
    expect(c.page).toContain('Huang said: I don’t know 260 times');
  });
});
