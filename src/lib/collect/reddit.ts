import { cleanText, USER_AGENT } from './fetch-feed';
import { normalizeUrl } from './url';
import type { RawItemInput, SourceDef } from './types';

let token: { value: string; expires: number } | undefined;

async function getToken(fetchImpl: typeof fetch): Promise<string | null> {
  const id = process.env.REDDIT_CLIENT_ID;
  const secret = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const res = await fetchImpl('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64'),
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': USER_AGENT,
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Reddit auth HTTP ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, expires: Date.now() + j.expires_in * 1000 };
  return token.value;
}

type RedditListing = { data: { children: { data: { title: string; permalink: string; selftext?: string; created_utc: number; stickied?: boolean; over_18?: boolean } }[] } };

export async function fetchReddit(s: SourceDef, fetchImpl: typeof fetch = fetch): Promise<RawItemInput[]> {
  const sub = s.subreddit!;
  const t = await getToken(fetchImpl);
  // Reddit blocks anonymous RSS/JSON everywhere (403/404/429), so without keys the source is simply skipped.
  if (!t) return [];
  const res = await fetchImpl(`https://oauth.reddit.com/r/${sub}/hot?limit=25`, {
    headers: { Authorization: `Bearer ${t}`, 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const j = (await res.json()) as RedditListing;
  return j.data.children
    .map((c) => c.data)
    .filter((d) => !d.stickied && !d.over_18)
    .map((d) => ({
      sourceId: s.id,
      category: s.category,
      url: normalizeUrl(`https://www.reddit.com${d.permalink}`),
      title: cleanText(d.title, 300),
      excerpt: cleanText(d.selftext ?? ''),
      publishedAt: new Date(d.created_utc * 1000),
    }));
}
