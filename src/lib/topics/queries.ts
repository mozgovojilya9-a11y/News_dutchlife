import { and, desc, eq, gte, type SQL } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { topics, type Category, type Topic } from '@/db/schema';
import { sortFeed, type FeedSort } from './rank';

export const FEED_MAX_AGE_DAYS = 7;

export async function listFeedTopics(db: Db, o: { category?: Category; showSerious: boolean; now?: Date; sort?: FeedSort }): Promise<Topic[]> {
  const now = o.now ?? new Date();
  const since = new Date(now.getTime() - FEED_MAX_AGE_DAYS * 24 * 3600 * 1000);
  const where: SQL[] = [gte(topics.createdAt, since)];
  if (o.category) where.push(eq(topics.category, o.category));
  if (!o.showSerious) where.push(eq(topics.serious, false));
  const rows = await db
    .select()
    .from(topics)
    .where(and(...where))
    .orderBy(desc(topics.score), desc(topics.createdAt))
    .limit(400);
  return sortFeed(rows, o.sort ?? 'hot', now).slice(0, 100);
}

export async function getTopic(db: Db, id: number): Promise<Topic | null> {
  const [t] = await db.select().from(topics).where(eq(topics.id, id));
  return t ?? null;
}
