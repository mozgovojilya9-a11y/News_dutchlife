import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fetchSource, fetchAll, type SourceDef } from '@/lib/collect/fetch-feed';

const fixture = (n: string) => readFileSync(join(__dirname, '../../fixtures', n), 'utf8');
const feedXml = fixture('feed.xml');
const garbage = fixture('garbage.html');

const src = (id: string, url: string): SourceDef => ({ id, name: id, category: 'news', kind: 'rss', url });

const fakeFetch = (async (input: RequestInfo | URL) => {
  const url = String(input);
  if (url.includes('good')) return new Response(feedXml, { status: 200 });
  if (url.includes('garbage')) return new Response(garbage, { status: 200 });
  if (url.includes('timeout')) throw new DOMException('aborted', 'AbortError');
  return new Response('nope', { status: 404 });
}) as typeof fetch;

describe('fetchSource', () => {
  it('parses an RSS feed into normalized items', async () => {
    const items = await fetchSource(src('good', 'https://good.test/rss'), fakeFetch);
    expect(items).toHaveLength(3);
    expect(items[0].url).toBe('https://example.com/a');
    expect(items[0].excerpt).toBe('Hello world');
    expect(items[0].sourceId).toBe('good');
    expect(items[0].category).toBe('news');
    expect(items[0].publishedAt).toBeInstanceOf(Date);
    expect(items[1].publishedAt).toBeNull();
  });
});

describe('fetchAll', () => {
  it('keeps going when sources fail', async () => {
    const res = await fetchAll(
      [src('good', 'https://good.test/rss'), src('bad', 'https://garbage.test/'), src('slow', 'https://timeout.test/')],
      fakeFetch,
    );
    expect(res.items).toHaveLength(3);
    expect(res.errors.map((e) => e.sourceId).sort()).toEqual(['bad', 'slow']);
  });
});

describe('fetchSource with Google Trends', () => {
  it('gives each trend its own url and a useful excerpt', async () => {
    const xml = fixture('trends.xml');
    const f = (async () => new Response(xml, { status: 200 })) as unknown as typeof fetch;
    const items = await fetchSource({ id: 'gt', name: 'gt', category: 'trends', kind: 'rss', url: 'https://trends.google.com/trending/rss?geo=NL' }, f);
    expect(items).toHaveLength(2);
    expect(new Set(items.map((i) => i.url)).size).toBe(2);
    expect(items[1].excerpt).toContain('Pakjesavond');
    expect(items[1].excerpt).toContain('50000+');
  });
});
