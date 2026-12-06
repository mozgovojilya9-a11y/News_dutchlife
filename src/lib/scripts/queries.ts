import { desc, eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { scripts, topics, type Script, type ScriptLength, type ScriptStatus, type Topic } from '@/db/schema';
import type { ScriptDoc } from './types';

export async function createScript(db: Db, topicId: number, length: ScriptLength, doc: ScriptDoc): Promise<number> {
  const [row] = await db.insert(scripts).values({ topicId, length, doc }).returning({ id: scripts.id });
  return row.id;
}

export async function getScript(db: Db, id: number): Promise<(Script & { topic: Topic }) | null> {
  const [row] = await db.select().from(scripts).innerJoin(topics, eq(scripts.topicId, topics.id)).where(eq(scripts.id, id));
  return row ? { ...row.scripts, topic: row.topics } : null;
}

export async function updateScript(db: Db, id: number, patch: { doc?: ScriptDoc; status?: ScriptStatus }): Promise<void> {
  await db
    .update(scripts)
    .set({ ...patch, updatedAt: new Date() })
    .where(eq(scripts.id, id));
}

export async function listScripts(db: Db): Promise<(Script & { topicTitle: string })[]> {
  const rows = await db
    .select()
    .from(scripts)
    .innerJoin(topics, eq(scripts.topicId, topics.id))
    .orderBy(desc(scripts.updatedAt));
  return rows.map((r) => ({ ...r.scripts, topicTitle: r.topics.titleRu }));
}

export async function listScriptsForTopic(db: Db, topicId: number): Promise<Script[]> {
  return db.select().from(scripts).where(eq(scripts.topicId, topicId)).orderBy(desc(scripts.createdAt));
}

export async function deleteScript(db: Db, id: number): Promise<void> {
  await db.delete(scripts).where(eq(scripts.id, id));
}
