import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';
import { USER_AGENT } from '@/lib/collect/fetch-feed';

const MIN_TEXT = 200;
const MAX_TEXT = 12_000;

export async function extractArticle(url: string, fetchImpl: typeof fetch = fetch): Promise<{ title: string; text: string } | null> {
  try {
    const res = await fetchImpl(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(10_000) });
    if (!res.ok) return null;
    const html = await res.text();
    const { document } = parseHTML(html);
    const article = new Readability(document as unknown as Document).parse();
    const text = (article?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text.length < MIN_TEXT) return null;
    return { title: (article?.title ?? '').trim(), text: text.slice(0, MAX_TEXT) };
  } catch {
    return null;
  }
}
