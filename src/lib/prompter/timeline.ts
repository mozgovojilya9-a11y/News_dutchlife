/**
 * Teleprompter timing. Speech pace is measured in "units": one unit is one word,
 * and punctuation adds a short pause, so the text moves like a person reads it.
 */

export const DEFAULT_WPM = 150;
export const MIN_WPM = 80;
export const MAX_WPM = 240;

export type Word = { text: string; para: number; start: number; units: number };

/** Duration of a word in units: 1 plus a pause after sentence ends and commas. */
export function wordUnits(word: string): number {
  if (/[.!?…]["»)]*$/.test(word)) return 1.6;
  if (/[,;:—–-]["»)]*$/.test(word)) return 1.25;
  return 1;
}

/** Paragraphs → words with cumulative start times (in units). A paragraph break adds a pause. */
export function buildTimeline(paragraphs: string[]): { words: Word[]; total: number } {
  const words: Word[] = [];
  let t = 0;
  paragraphs.forEach((p, para) => {
    if (para > 0) t += 0.8;
    for (const text of p.split(/\s+/).filter(Boolean)) {
      const units = wordUnits(text);
      words.push({ text, para, start: t, units });
      t += units;
    }
  });
  return { words, total: t };
}

/** Index of the word being spoken at time `units` (binary search over starts). */
export function wordAt(words: Word[], units: number): number {
  let lo = 0;
  let hi = words.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (words[mid].start <= units) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** A rendered line of text: its top offset and the time span its words cover. */
export type Line = { top: number; height: number; start: number; end: number; first: number; last: number };

/** Groups measured word tops (same order as `words`) into lines. */
export function buildLines(words: Word[], tops: number[], lastHeight: number): Line[] {
  const lines: Line[] = [];
  words.forEach((w, i) => {
    const cur = lines[lines.length - 1];
    if (cur && Math.abs(tops[i] - cur.top) < 2) {
      cur.end = w.start + w.units;
      cur.last = i;
    } else {
      lines.push({ top: tops[i], height: 0, start: w.start, end: w.start + w.units, first: i, last: i });
    }
  });
  lines.forEach((l, i) => {
    l.height = i + 1 < lines.length ? lines[i + 1].top - l.top : lastHeight;
  });
  return lines;
}

function lineAtUnits(lines: Line[], units: number): number {
  let i = 0;
  while (i + 1 < lines.length && lines[i + 1].start <= units) i++;
  return i;
}

/** Vertical offset that should sit under the reading line at time `units`: moves smoothly within each line. */
export function offsetAt(lines: Line[], units: number): number {
  if (!lines.length) return 0;
  const l = lines[lineAtUnits(lines, units)];
  // Time between this line's start and the next line's start, so line-break pauses scroll smoothly too.
  const next = lines[lines.indexOf(l) + 1];
  const span = (next ? next.start : l.end) - l.start;
  const frac = span > 0 ? Math.min(1, Math.max(0, (units - l.start) / span)) : 0;
  return l.top + frac * l.height;
}

/** Inverse of offsetAt: the time that corresponds to a scrolled offset (used after manual scrolling). */
export function unitsAt(lines: Line[], offset: number): number {
  if (!lines.length) return 0;
  if (offset <= lines[0].top) return 0;
  let i = 0;
  while (i + 1 < lines.length && lines[i + 1].top <= offset) i++;
  const l = lines[i];
  const next = lines[i + 1];
  const span = (next ? next.start : l.end) - l.start;
  const frac = l.height > 0 ? Math.min(1, (offset - l.top) / l.height) : 0;
  return l.start + frac * span;
}

/** "m:ss" for a number of seconds. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
