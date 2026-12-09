import { describe, it, expect } from 'vitest';
import { hotScore, sortFeed, sourceSites } from '@/lib/topics/rank';

const NOW = new Date('2026-12-09T12:00:00Z');
const t = (title: string, score: number, daysAgo: number, extra: { trendRu?: string; sourceUrls?: string[] } = {}) => ({
  title, score, trendRu: extra.trendRu ?? '', sourceUrls: extra.sourceUrls ?? ['https://a.com/1'],
  createdAt: new Date(NOW.getTime() - daysAgo * 86_400_000),
});

describe('feed ranking', () => {
  it('counts different sites, not links', () => {
    expect(sourceSites({ sourceUrls: ['https://www.a.com/1', 'https://a.com/2', 'https://b.com/x'] })).toBe(2);
  });
  it('prefers a fresh trending topic over an old high score', () => {
    const list = [t('old ten', 10, 4), t('fresh seven on a wave', 7, 0.1, { trendRu: 'Синтерклаас' }), t('fresh five', 5, 0)];
    expect(sortFeed(list, 'hot', NOW).map((x) => x.title)).toEqual(['fresh seven on a wave', 'fresh five', 'old ten']);
    expect(sortFeed(list, 'top', NOW)).toBe(list);
  });
  it('gives a bonus for wide coverage', () => {
    expect(hotScore(t('a', 6, 0, { sourceUrls: ['https://a.com', 'https://b.com', 'https://c.com'] }), NOW)).toBe(7);
  });
});
