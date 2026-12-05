import { describe, it, expect } from 'vitest';
import { timeAgo, CATEGORY_LABEL } from '@/lib/ui/format';

const now = new Date('2026-12-05T12:00:00Z');
const ago = (ms: number) => new Date(now.getTime() - ms);

describe('timeAgo', () => {
  it('shows minutes', () => expect(timeAgo(ago(5 * 60e3), now)).toBe('5 мин назад'));
  it('shows just now under a minute', () => expect(timeAgo(ago(10e3), now)).toBe('только что'));
  it('shows hours', () => expect(timeAgo(ago(3 * 3600e3), now)).toBe('3 ч назад'));
  it('shows days', () => expect(timeAgo(ago(2 * 86400e3), now)).toBe('2 д назад'));
});

describe('CATEGORY_LABEL', () => {
  it('has Russian labels', () => expect(CATEGORY_LABEL).toEqual({ news: 'Новости', memes: 'Мемы', trends: 'Тренды' }));
});

import { safeHref } from '@/lib/ui/format';
import { parseHashtags } from '@/lib/scripts/markup';

describe('safeHref', () => {
  it('keeps http and https links', () => {
    expect(safeHref('https://bbc.com/a')).toBe('https://bbc.com/a');
    expect(safeHref('http://a.test/')).toBe('http://a.test/');
  });
  it('drops javascript and data links', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    expect(safeHref(' JavaScript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,x')).toBeUndefined();
  });
  it('drops garbage', () => expect(safeHref('not a url')).toBeUndefined());
});

describe('parseHashtags', () => {
  it('splits on spaces and commas and adds #', () => expect(parseHashtags('#a b, #c  ')).toEqual(['#a', '#b', '#c']));
  it('returns [] for empty input', () => expect(parseHashtags('   ')).toEqual([]));
});
