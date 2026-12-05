import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb } from '@/db/test-db';
import { topics, scripts, rawItems } from '@/db/schema';

describe('db schema', () => {
  it('stores a topic and a script with defaults', async () => {
    const db = await createTestDb();
    const [t] = await db
      .insert(topics)
      .values({ titleRu: 'Т', summaryRu: 'С', category: 'news', score: 5, scoreReason: 'r', sourceUrls: [] })
      .returning();
    const [s] = await db
      .insert(scripts)
      .values({ topicId: t.id, length: 'normal', doc: { blocks: [], caption: '', hashtags: [], sources: [], unverified: false } })
      .returning();
    const [read] = await db.select().from(scripts).where(eq(scripts.id, s.id));
    expect(read.status).toBe('draft');
    const [rt] = await db.select().from(topics).where(eq(topics.id, t.id));
    expect(rt.serious).toBe(false);
  });

  it('dedupes raw items by url', async () => {
    const db = await createTestDb();
    const row = { sourceId: 'x', category: 'news' as const, url: 'https://a.com/1', title: 't', excerpt: 'e' };
    await db.insert(rawItems).values(row).onConflictDoNothing();
    await db.insert(rawItems).values(row).onConflictDoNothing();
    const all = await db.select().from(rawItems);
    expect(all).toHaveLength(1);
  });
});
