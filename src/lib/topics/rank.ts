import type { Topic } from '@/db/schema';
import { hostOf } from '@/lib/ui/format';

export type FeedSort = 'hot' | 'top';

/** Different sites among the topic's sources: how widely the story is covered. */
export function sourceSites(t: Pick<Topic, 'sourceUrls'>): number {
  return new Set(t.sourceUrls.map(hostOf)).size;
}

/**
 * "Hot" rank for TikTok: a good topic is worth most while it is fresh and on a wave.
 * Score, plus a bonus for riding a trend and for wide coverage, minus 1.5 points per day of age.
 */
export function hotScore(t: Pick<Topic, 'score' | 'trendRu' | 'sourceUrls' | 'createdAt'>, now: Date): number {
  const ageDays = Math.max(0, now.getTime() - t.createdAt.getTime()) / 86_400_000;
  const wave = (t.trendRu ? 1.5 : 0) + Math.min(sourceSites(t) - 1, 3) * 0.5;
  return t.score + wave - ageDays * 1.5;
}

export function sortFeed<T extends Pick<Topic, 'score' | 'trendRu' | 'sourceUrls' | 'createdAt'>>(list: T[], sort: FeedSort, now: Date): T[] {
  if (sort === 'top') return list;
  return list
    .map((t) => ({ t, h: hotScore(t, now) }))
    .sort((a, b) => b.h - a.h || b.t.createdAt.getTime() - a.t.createdAt.getTime())
    .map((x) => x.t);
}
