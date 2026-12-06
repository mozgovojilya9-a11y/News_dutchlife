import { describe, it, expect } from 'vitest';
import { buildLines, buildTimeline, formatClock, offsetAt, unitsAt, wordAt, wordUnits } from '@/lib/prompter/timeline';

describe('wordUnits', () => {
  it('adds pauses after punctuation', () => {
    expect(wordUnits('кот')).toBe(1);
    expect(wordUnits('кот,')).toBe(1.25);
    expect(wordUnits('кот.')).toBe(1.6);
    expect(wordUnits('правда?»')).toBe(1.6);
  });
});

describe('buildTimeline', () => {
  it('counts words and paragraph pauses', () => {
    const { words, total } = buildTimeline(['раз два', 'три']);
    expect(words.map((w) => w.text)).toEqual(['раз', 'два', 'три']);
    expect(words.map((w) => w.start)).toEqual([0, 1, 2.8]);
    expect(total).toBe(3.8);
  });
  it('handles empty input', () => {
    expect(buildTimeline([])).toEqual({ words: [], total: 0 });
  });
});

describe('wordAt', () => {
  const { words } = buildTimeline(['a b c d']);
  it('finds the word being spoken', () => {
    expect(wordAt(words, 0)).toBe(0);
    expect(wordAt(words, 1.5)).toBe(1);
    expect(wordAt(words, 99)).toBe(3);
    expect(wordAt([], 1)).toBe(-1);
  });
});

describe('lines and offsets', () => {
  // 4 words, two per line; lines 50px apart.
  const { words } = buildTimeline(['a b c d']);
  const lines = buildLines(words, [0, 0, 50, 50], 50);

  it('groups words by their top', () => {
    expect(lines).toHaveLength(2);
    expect(lines[0]).toMatchObject({ top: 0, height: 50, start: 0, end: 2, first: 0, last: 1 });
    expect(lines[1]).toMatchObject({ top: 50, start: 2, end: 4, first: 2, last: 3 });
  });

  it('scrolls smoothly within a line', () => {
    expect(offsetAt(lines, 0)).toBe(0);
    expect(offsetAt(lines, 1)).toBe(25);
    expect(offsetAt(lines, 2)).toBe(50);
    expect(offsetAt(lines, 3)).toBe(75);
  });

  it('maps an offset back to time', () => {
    for (const u of [0, 1, 2, 3]) expect(unitsAt(lines, offsetAt(lines, u))).toBeCloseTo(u);
    expect(unitsAt(lines, -10)).toBe(0);
  });
});

describe('formatClock', () => {
  it('formats seconds', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(61.4)).toBe('1:01');
  });
});
