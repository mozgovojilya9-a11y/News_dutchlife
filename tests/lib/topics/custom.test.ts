import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb } from '@/db/test-db';
import { topics } from '@/db/schema';
import { createCustomTopic } from '@/lib/topics/custom';
import type { AiProvider } from '@/lib/ai';

const ai: AiProvider = {
  name: 'gemini',
  async json<T>() {
    return { titleRu: 'Кот-мэр', summaryRu: 'Кота снова выбрали мэром.', category: 'news', score: 9, scoreReason: 'котики', serious: false } as T;
  },
  async *stream() {},
  async text() { return ''; },
};
const article = async () => ({ title: 'Cat mayor', text: 'A cat was elected mayor. '.repeat(20) });
const unreadable = async () => null;

describe('createCustomTopic', () => {
  it('requires a url or a note', async () => {
    const db = await createTestDb();
    expect(await createCustomTopic({ db, ai, extract: article }, {})).toEqual({ ok: false, error: 'Вставь ссылку или опиши тему' });
  });
  it('asks for a note when the link cannot be read', async () => {
    const db = await createTestDb();
    expect(await createCustomTopic({ db, ai, extract: unreadable }, { url: 'https://tiktok.com/x' })).toEqual({
      ok: false,
      error: 'Не получилось прочитать ссылку — опиши, что там происходит',
    });
  });
  it('creates an unverified topic from a note when the link cannot be read', async () => {
    const db = await createTestDb();
    const r = await createCustomTopic({ db, ai, extract: unreadable }, { url: 'https://tiktok.com/x', note: 'Кот стал мэром' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [t] = await db.select().from(topics).where(eq(topics.id, r.topicId));
    expect(t.unverified).toBe(true);
    expect(t.custom).toBe(true);
    expect(t.contextText).toContain('Со слов автора');
    expect(t.authorNote).toBe('Кот стал мэром');
    expect(t.sourceUrls).toEqual(['https://tiktok.com/x']);
    expect(t.titleRu).toBe('Кот-мэр');
  });
  it('creates a verified topic from a readable article', async () => {
    const db = await createTestDb();
    const r = await createCustomTopic({ db, ai, extract: article }, { url: 'https://news.test/cat' });
    if (!r.ok) throw new Error('expected ok');
    const [t] = await db.select().from(topics).where(eq(topics.id, r.topicId));
    expect(t.unverified).toBe(false);
    expect(t.contextText).toContain('A cat was elected mayor');
  });
  it('creates a topic from a note only', async () => {
    const db = await createTestDb();
    const r = await createCustomTopic({ db, ai, extract: article }, { note: 'Кот стал мэром' });
    if (!r.ok) throw new Error('expected ok');
    const [t] = await db.select().from(topics).where(eq(topics.id, r.topicId));
    expect(t.unverified).toBe(true);
    expect(t.sourceUrls).toEqual([]);
  });
});
