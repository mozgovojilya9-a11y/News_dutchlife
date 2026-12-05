import Parser from 'rss-parser';
import { normalizeUrl } from './url';
import { fetchReddit } from './reddit';
import type { FetchAllResult, RawItemInput, SourceDef } from './types';

export type { SourceDef, RawItemInput, FetchAllResult } from './types';

export const USER_AGENT = 'dutchlife-news/1.0';
const PER_SOURCE = 25;
type TrendFields = { 'ht:approx_traffic'?: string; 'ht:news_item'?: { 'ht:news_item_title'?: string[] }[] };
const parser = new Parser<Record<string, unknown>, TrendFields>({
  customFields: { item: ['ht:approx_traffic', ['ht:news_item', 'ht:news_item', { keepArray: true }]] },
});

function trendExcerpt(i: TrendFields): string {
  const titles = (i['ht:news_item'] ?? []).flatMap((n) => n['ht:news_item_title'] ?? []);
  const traffic = i['ht:approx_traffic'] ? `Поисков: ${i['ht:approx_traffic']}. ` : '';
  return traffic + titles.join(' · ');
}

export function cleanText(html: string, max = 500): string {
  const text = html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? text.slice(0, max - 1) + '…' : text;
}

export async function fetchRss(s: SourceDef, fetchImpl: typeof fetch = fetch): Promise<RawItemInput[]> {
  const res = await fetchImpl(s.url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const feed = await parser.parseString(await res.text());
  const items = (feed.items ?? []).filter((i) => i.link && i.title).slice(0, PER_SOURCE);
  const linkCount = new Map<string, number>();
  for (const i of items) linkCount.set(i.link!, (linkCount.get(i.link!) ?? 0) + 1);
  return items.map((i) => {
      const date = i.isoDate ?? i.pubDate;
      const d = date ? new Date(date) : null;
      // Some feeds (Google Trends) reuse one link for every item: make the url unique per title.
      const shared = (linkCount.get(i.link!) ?? 0) > 1;
      const link = shared ? `${i.link}${i.link!.includes('?') ? '&' : '?'}q=${encodeURIComponent(i.title!)}` : i.link!;
      const body = i.contentSnippet ?? i.content ?? i.summary ?? '';
      return {
        sourceId: s.id,
        category: s.category,
        url: normalizeUrl(link),
        title: cleanText(i.title!, 300),
        excerpt: cleanText(body || trendExcerpt(i)),
        publishedAt: d && !isNaN(d.getTime()) ? d : null,
      };
    });
}

export function fetchSource(s: SourceDef, fetchImpl: typeof fetch = fetch): Promise<RawItemInput[]> {
  return s.kind === 'reddit' ? fetchReddit(s, fetchImpl) : fetchRss(s, fetchImpl);
}

export async function fetchAll(sources: SourceDef[], fetchImpl: typeof fetch = fetch): Promise<FetchAllResult> {
  const results = await Promise.allSettled(sources.map((s) => fetchSource(s, fetchImpl)));
  const out: FetchAllResult = { items: [], errors: [] };
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') out.items.push(...r.value);
    else out.errors.push({ sourceId: sources[i].id, message: r.reason instanceof Error ? r.reason.message : String(r.reason) });
  });
  return out;
}
