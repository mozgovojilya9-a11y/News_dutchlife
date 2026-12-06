import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { topics } from '@/db/schema';
import { createScript, getScript, updateScript, listScripts } from '@/lib/scripts/queries';
import type { ScriptDoc } from '@/lib/scripts/types';

const doc: ScriptDoc = { blocks: [{ kind: 'hook', timing: '0–3 с', text: 'х' }], caption: 'c', hashtags: ['#a'], sources: [], unverified: false };

async function seed() {
  const db = await createTestDb();
  const [t] = await db.insert(topics).values({ titleRu: 'Тема', summaryRu: 's', category: 'news', score: 5, scoreReason: '', sourceUrls: [] }).returning();
  return { db, topicId: t.id };
}

describe('script queries', () => {
  it('creates and reads a script with its topic', async () => {
    const { db, topicId } = await seed();
    const id = await createScript(db, topicId, 'normal', doc);
    const s = await getScript(db, id);
    expect(s?.doc).toEqual(doc);
    expect(s?.topic.titleRu).toBe('Тема');
  });
  it('returns null for a missing script', async () => {
    const { db } = await seed();
    expect(await getScript(db, 999)).toBeNull();
  });
  it('updates status and bumps updatedAt', async () => {
    const { db, topicId } = await seed();
    const id = await createScript(db, topicId, 'normal', doc);
    const before = (await getScript(db, id))!.updatedAt;
    await new Promise((r) => setTimeout(r, 10));
    await updateScript(db, id, { status: 'filmed' });
    const after = (await getScript(db, id))!;
    expect(after.status).toBe('filmed');
    expect(after.updatedAt.getTime()).toBeGreaterThan(before.getTime());
  });
  it('lists scripts by updatedAt desc with topic titles', async () => {
    const { db, topicId } = await seed();
    const a = await createScript(db, topicId, 'short', doc);
    const b = await createScript(db, topicId, 'long', doc);
    await new Promise((r) => setTimeout(r, 10));
    await updateScript(db, a, { doc: { ...doc, caption: 'new' } });
    const list = await listScripts(db);
    expect(list.map((s) => s.id)).toEqual([a, b]);
    expect(list[0].topicTitle).toBe('Тема');
  });
});

describe('deleteScript', () => {
  it('removes the script', async () => {
    const { createTestDb } = await import('@/db/test-db');
    const { topics } = await import('@/db/schema');
    const { createScript, deleteScript, getScript } = await import('@/lib/scripts/queries');
    const db = await createTestDb();
    const [t] = await db.insert(topics).values({ titleRu: 'Т', summaryRu: 'С', category: 'news', score: 1, scoreReason: '', sourceUrls: [] }).returning();
    const id = await createScript(db, t.id, 'normal', { blocks: [], caption: '', hashtags: [], sources: [], unverified: false });
    await deleteScript(db, id);
    expect(await getScript(db, id)).toBeNull();
  });
});
