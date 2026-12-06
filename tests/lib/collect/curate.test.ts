import { describe, it, expect } from 'vitest';
import { parseCuration, buildCurationPrompt } from '@/lib/collect/curate';

const valid = { titleRu: 'Заголовок', summaryRu: 'Пересказ.', category: 'news', score: 7, scoreReason: 'смешно', serious: false };

describe('parseCuration', () => {
  it('drops foreign ids and clamps score', () => {
    const r = parseCuration({ topics: [{ ...valid, itemIds: [1, 99], score: 14 }] }, new Set([1, 2]));
    expect(r).toHaveLength(1);
    expect(r[0].itemIds).toEqual([1]);
    expect(r[0].score).toBe(10);
  });
  it('clamps negative score to 0 and rounds', () => {
    const r = parseCuration({ topics: [{ ...valid, itemIds: [1], score: -3 }, { ...valid, itemIds: [2], score: 6.6 }] }, new Set([1, 2]));
    expect(r.map((t) => t.score)).toEqual([0, 7]);
  });
  it('drops a topic without titleRu', () => {
    const noTitle: Partial<typeof valid> = { ...valid };
    delete noTitle.titleRu;
    expect(parseCuration({ topics: [{ ...noTitle, itemIds: [1] }] }, new Set([1]))).toEqual([]);
  });
  it('drops a topic with an unknown category', () => {
    expect(parseCuration({ topics: [{ ...valid, category: 'sport', itemIds: [1] }] }, new Set([1]))).toEqual([]);
  });
  it('drops a topic whose ids are all foreign', () => {
    expect(parseCuration({ topics: [{ ...valid, itemIds: [5] }] }, new Set([1]))).toEqual([]);
  });
  it('returns [] for non-object input', () => {
    expect(parseCuration('not json', new Set([1]))).toEqual([]);
  });
  it('keeps valid topics next to invalid ones', () => {
    const r = parseCuration({ topics: [{ ...valid, itemIds: [1] }, { bad: true }] }, new Set([1]));
    expect(r).toHaveLength(1);
  });
});

describe('buildCurationPrompt', () => {
  it('mentions war and Ukraine in the rules and lists every item', () => {
    const { system, prompt } = buildCurationPrompt([
      { id: 11, title: 'Cat elected mayor', excerpt: 'e1', category: 'news' },
      { id: 12, title: 'New meme format', excerpt: 'e2', category: 'memes' },
    ]);
    expect(system).toMatch(/войн/);
    expect(system).toMatch(/Украин/);
    expect(prompt).toContain('11');
    expect(prompt).toContain('Cat elected mayor');
    expect(prompt).toContain('12');
    expect(prompt).toContain('New meme format');
  });
});

describe('angleRu', () => {
  it('keeps the video angle and defaults it to empty', async () => {
    const { parseCuration, CURATION_SCHEMA } = await import('@/lib/collect/curate');
    const base = { itemIds: [1], titleRu: 'Т', summaryRu: 'С', category: 'news', score: 7, scoreReason: '', serious: false };
    expect(parseCuration({ topics: [{ ...base, angleRu: ' Начать с мема «Это норма?» ' }] }, new Set([1]))[0].angleRu).toBe('Начать с мема «Это норма?»');
    expect(parseCuration({ topics: [base] }, new Set([1]))[0].angleRu).toBe('');
    expect(CURATION_SCHEMA.properties.topics.items.required).toContain('angleRu');
  });
});
