import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { extractArticle } from '@/lib/topics/extract';

const fx = (n: string) => readFileSync(join(__dirname, '../../fixtures', n), 'utf8');
const fetchHtml = (html: string) => (async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } })) as unknown as typeof fetch;

describe('extractArticle', () => {
  it('extracts readable article text', async () => {
    const r = await extractArticle('https://news.test/cat', fetchHtml(fx('article.html')));
    expect(r?.text).toContain('ginger cat named Stubbs');
    expect(r?.title).toContain('Cat elected mayor');
  });
  it('returns null for an almost empty page', async () => {
    expect(await extractArticle('https://tiktok.com/@x/video/1', fetchHtml(fx('tiktok.html')))).toBeNull();
  });
  it('returns null when fetch throws', async () => {
    const boom = (async () => { throw new Error('net'); }) as unknown as typeof fetch;
    expect(await extractArticle('https://x.test', boom)).toBeNull();
  });
  it('returns null on a non-OK status', async () => {
    const nf = (async () => new Response('x', { status: 404 })) as unknown as typeof fetch;
    expect(await extractArticle('https://x.test', nf)).toBeNull();
  });
});
