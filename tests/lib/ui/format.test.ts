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
