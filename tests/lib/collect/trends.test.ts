import { describe, it, expect } from 'vitest';
import { mentionsTrend, parseTraffic, rankByHype, trendsFrom, words, type RadarItem } from '@/lib/collect/trends';

const NOW = new Date('2026-12-09T12:00:00Z');
const it_ = (id: number, sourceId: string, title: string, excerpt = '', hoursAgo = 30): RadarItem => ({
  id, sourceId, title, excerpt, publishedAt: new Date(NOW.getTime() - hoursAgo * 3_600_000),
});

describe('words and traffic', () => {
  it('keeps significant words in any alphabet', () => {
    expect([...words('Кот стал мэром of the Amsterdam!')]).toEqual(['стал', 'мэром', 'amsterdam']);
  });
  it('reads Google Trends volumes', () => {
    expect(parseTraffic('Поисков: 200K+. Some news')).toBe(200_000);
    expect(parseTraffic('Поисков: 2M+.')).toBe(2_000_000);
    expect(parseTraffic('nothing')).toBe(0);
  });
});

describe('trendsFrom', () => {
  it('takes search terms from Google Trends items, biggest first', () => {
    const t = trendsFrom([
      it_(1, 'gtrends_us', 'taylor swift', 'Поисков: 50K+.'),
      it_(2, 'gtrends_nl', 'sinterklaas', 'Поисков: 500K+.'),
      it_(3, 'bbc_world', 'Not a trend'),
    ]);
    expect(t).toEqual([
      { term: 'sinterklaas', traffic: 500_000 },
      { term: 'taylor swift', traffic: 50_000 },
    ]);
  });
});

describe('mentionsTrend', () => {
  it('needs every significant word of the trend', () => {
    expect(mentionsTrend('Taylor Swift cancels show in Amsterdam', 'taylor swift')).toBe(true);
    expect(mentionsTrend('Taylor Lautner news', 'taylor swift')).toBe(false);
  });
});

describe('rankByHype', () => {
  it('puts viral, widely covered, trending and fresh stories first', () => {
    const items = [
      it_(1, 'bbc_world', 'Central bank keeps interest rates unchanged'),
      it_(2, 'boredpanda', 'Cat elected mayor of small town'),
      it_(3, 'guardian_world', 'Huge storm hits Amsterdam canals', '', 2),
      it_(4, 'npr_world', 'Storm floods Amsterdam canals overnight'),
      it_(5, 'ap', 'Amsterdam storm canals closed'),
    ];
    const r = rankByHype(items, [], NOW);
    expect(r[0].id).toBe(3); // three sources + fresh
    expect(r.at(-1)!.id).toBe(1);
    expect(r.find((x) => x.id === 3)!.buzz).toBe(2);
  });

  it('marks items that match a search trend', () => {
    const r = rankByHype([it_(1, 'bbc_world', 'Sinterklaas arrives by helicopter'), it_(2, 'bbc_world', 'Budget talks continue')], [{ term: 'sinterklaas', traffic: 500_000 }], NOW);
    expect(r[0]).toMatchObject({ id: 1, trend: 'sinterklaas' });
    expect(r[1].trend).toBeNull();
  });
});
