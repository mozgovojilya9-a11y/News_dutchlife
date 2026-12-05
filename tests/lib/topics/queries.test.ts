import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { topics } from '@/db/schema';
import { listFeedTopics, getTopic } from '@/lib/topics/queries';

const NOW = new Date('2026-12-05T12:00:00Z');
const DAY = 24 * 3600 * 1000;
const base = { summaryRu: 's', scoreReason: 'r', sourceUrls: [] as string[] };

async function seed() {
  const db = await createTestDb();
  await db.insert(topics).values([
    { ...base, titleRu: 'low', category: 'news', score: 3, createdAt: new Date(NOW.getTime() - DAY) },
    { ...base, titleRu: 'high', category: 'news', score: 9, createdAt: new Date(NOW.getTime() - DAY) },
    { ...base, titleRu: 'mid', category: 'memes', score: 6, createdAt: new Date(NOW.getTime() - DAY) },
    { ...base, titleRu: 'old', category: 'news', score: 10, createdAt: new Date(NOW.getTime() - 8 * DAY) },
    { ...base, titleRu: 'war', category: 'news', score: 8, serious: true, createdAt: new Date(NOW.getTime() - DAY) },
  ]);
  return db;
}

describe('listFeedTopics', () => {
  it('orders by score and hides old and serious topics', async () => {
    const db = await seed();
    const r = await listFeedTopics(db, { showSerious: false, now: NOW });
    expect(r.map((t) => t.titleRu)).toEqual(['high', 'mid', 'low']);
  });
  it('shows serious topics when asked', async () => {
    const db = await seed();
    const r = await listFeedTopics(db, { showSerious: true, now: NOW });
    expect(r.map((t) => t.titleRu)).toContain('war');
  });
  it('filters by category', async () => {
    const db = await seed();
    const r = await listFeedTopics(db, { category: 'memes', showSerious: false, now: NOW });
    expect(r.map((t) => t.titleRu)).toEqual(['mid']);
  });
});

describe('getTopic', () => {
  it('returns null for a missing id', async () => {
    const db = await createTestDb();
    expect(await getTopic(db, 123)).toBeNull();
  });
});
