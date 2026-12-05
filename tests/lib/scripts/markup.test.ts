import { describe, it, expect } from 'vitest';
import { parseScriptMarkup, formatScriptForCopy } from '@/lib/scripts/markup';

const FULL = `## ХУК | 0–3 с
Чувак продал дом за мем. [ВСТАВКА: скрин твита]
## СУТЬ | 3–40 с
Короче, история такая.
## ПАНЧ | 40–52 с
Вот это поворот.
## ПРИЗЫВ | 52–60 с
А вы бы продали?
## ПОДПИСЬ
Дом за мем 🏠
## ХЭШТЕГИ
#новости #мемы мемдня
## ИСТОЧНИКИ
- BBC | https://bbc.com/a
- Без ссылки`;

describe('parseScriptMarkup', () => {
  it('parses a full script', () => {
    const d = parseScriptMarkup(FULL, false);
    expect(d.blocks.map((b) => b.kind)).toEqual(['hook', 'body', 'punch', 'cta']);
    expect(d.blocks[0].timing).toBe('0–3 с');
    expect(d.blocks[0].text).toBe('Чувак продал дом за мем. [ВСТАВКА: скрин твита]');
    expect(d.caption).toBe('Дом за мем 🏠');
    expect(d.hashtags).toEqual(['#новости', '#мемы', '#мемдня']);
    expect(d.sources).toEqual([{ title: 'BBC', url: 'https://bbc.com/a' }, { title: 'Без ссылки', url: '' }]);
    expect(d.unverified).toBe(false);
  });
  it('keeps two body sections', () => {
    const d = parseScriptMarkup('## СУТЬ | 3–20 с\nа\n## СУТЬ | 20–40 с\nб', false);
    expect(d.blocks.map((b) => b.text)).toEqual(['а', 'б']);
  });
  it('puts preamble text into the first body', () => {
    const d = parseScriptMarkup('Вот сценарий:\n## ХУК | 0–3 с\nх\n## СУТЬ | 3–40 с\nс', false);
    expect(d.blocks[1].text).toBe('Вот сценарий:\nс');
  });
  it('creates a body for preamble when there is no body section', () => {
    const d = parseScriptMarkup('Вступление\n## ХУК | 0–3 с\nх', false);
    expect(d.blocks.find((b) => b.kind === 'body')?.text).toBe('Вступление');
  });
  it('is tolerant to case and spacing in headers', () => {
    const d = parseScriptMarkup('##   хук|0-3 с\nх', false);
    expect(d.blocks[0]).toEqual({ kind: 'hook', timing: '0-3 с', text: 'х' });
  });
  it('treats unknown headers as body', () => {
    const d = parseScriptMarkup('## ЧТО-ТО\nтекст', false);
    expect(d.blocks[0].kind).toBe('body');
  });
  it('returns empty sources when missing', () => {
    expect(parseScriptMarkup('## ХУК | 0–3 с\nх', false).sources).toEqual([]);
  });
  it('handles a stream cut mid-body', () => {
    const d = parseScriptMarkup('## ХУК | 0–3 с\nх\n## СУТЬ | 3–40 с\nКороче, ист', true);
    expect(d.blocks.map((b) => b.kind)).toEqual(['hook', 'body']);
    expect(d.blocks[1].text).toBe('Короче, ист');
    expect(d.unverified).toBe(true);
  });
  it('returns no blocks for empty input', () => {
    expect(parseScriptMarkup('', false).blocks).toEqual([]);
  });
  it('skips empty sections', () => {
    expect(parseScriptMarkup('## ХУК | 0–3 с\n\n## СУТЬ | 3–40 с\nс', false).blocks).toHaveLength(1);
  });
});

describe('formatScriptForCopy', () => {
  it('round-trips through the parser', () => {
    const d = parseScriptMarkup(FULL, true);
    d.hashtags = ['#a', '#b', '#c', '#d', '#e', '#f'];
    d.sources = [{ title: 'A', url: 'https://a' }, { title: 'B', url: 'https://b' }];
    expect(parseScriptMarkup(formatScriptForCopy(d), true)).toEqual(d);
  });
});

import { cleanBlockReply } from '@/lib/scripts/markup';

describe('cleanBlockReply', () => {
  it('strips a leading header line', () => expect(cleanBlockReply('## ХУК | 0–3 с\nНовый хук')).toBe('Новый хук'));
  it('strips wrapping quotes', () => expect(cleanBlockReply('«Новый\nхук»')).toBe('Новый\nхук'));
  it('keeps plain text', () => expect(cleanBlockReply('  Текст  ')).toBe('Текст'));
});
