/**
 * Trend radar: before the AI sees anything, rank fresh items by how likely they are to fly on TikTok.
 * Signals: what people search right now (Google Trends), how many different sources write about the
 * same story, how viral the source usually is, and freshness.
 */

export type RadarItem = { id: number; sourceId: string; title: string; excerpt: string; publishedAt: Date | null };
export type Trend = { term: string; traffic: number };

/** How often a source brings stories that work as funny short videos (0 = dry news). */
export const SOURCE_WEIGHT: Record<string, number> = {
  boredpanda: 3,
  dailydot: 3,
  indy100: 2,
  dexerto: 2,
  kym_news: 2,
  kym_memes: 2,
  sky_strange: 3,
  nu_opmerkelijk: 3,
  ad_bizar: 3,
  lemmy_nottheonion: 3,
  lemmy_memes: 2,
  lemmy_funny: 2,
  reddit_nottheonion: 3,
  reddit_memes: 2,
  reddit_outoftheloop: 2,
  reddit_interestingasfuck: 2,
};

const isTrendSource = (id: string) => id.startsWith('gtrends_');

const STOP = new Set(
  'that this with from have will what when your about after their there more were been into than over just like they them says said would could video watch news world über eine einen nicht voor deze naar zijn heeft'.split(
    ' ',
  ),
);

/** Significant words of a text: 4+ letters, lowercased, without common filler. */
export function words(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) ?? []) if (!STOP.has(w)) out.add(w);
  return out;
}

/** "200K+" → 200000, "2M+" → 2000000. */
export function parseTraffic(text: string): number {
  const m = text.match(/Поисков:\s*([\d.,]+)\s*([KkMm]?)/) ?? text.match(/^([\d.,]+)\s*([KkMm]?)\+?$/);
  if (!m) return 0;
  const n = Number(m[1].replace(',', '.'));
  return Math.round(n * (m[2].toLowerCase() === 'm' ? 1e6 : m[2].toLowerCase() === 'k' ? 1e3 : 1));
}

/** What people search right now, from the Google Trends items of this batch, biggest first. */
export function trendsFrom(items: RadarItem[]): Trend[] {
  const best = new Map<string, number>();
  for (const i of items) {
    if (!isTrendSource(i.sourceId)) continue;
    const term = i.title.trim();
    if (!term) continue;
    best.set(term, Math.max(best.get(term) ?? 0, parseTraffic(i.excerpt)));
  }
  return [...best].map(([term, traffic]) => ({ term, traffic })).sort((a, b) => b.traffic - a.traffic);
}

/** True when every significant word of the trend appears in the text (so "Taylor Swift" needs both). */
export function mentionsTrend(text: string, trend: string): boolean {
  const need = [...words(trend)];
  if (!need.length) return false;
  const have = words(text);
  return need.every((w) => have.has(w));
}

export type Ranked<T> = T & { hype: number; buzz: number; trend: string | null };

/**
 * Scores each item: viral source, other sources on the same story (buzz), a match with a search trend,
 * freshness. Returns the items sorted from most to least promising.
 */
export function rankByHype<T extends RadarItem>(items: T[], trends: Trend[], now = new Date()): Ranked<T>[] {
  const bag = items.map((i) => words(i.title));
  const ranked = items.map((item, idx) => {
    // Other sources whose headline shares at least two significant words: the same story elsewhere.
    const sources = new Set<string>();
    for (let j = 0; j < items.length; j++) {
      if (j === idx || items[j].sourceId === item.sourceId) continue;
      let shared = 0;
      for (const w of bag[idx]) if (bag[j].has(w) && ++shared >= 2) break;
      if (shared >= 2) sources.add(items[j].sourceId);
    }
    const buzz = sources.size;
    const text = `${item.title} ${item.excerpt}`;
    const trend = isTrendSource(item.sourceId) ? item.title : (trends.find((t) => mentionsTrend(text, t.term))?.term ?? null);
    const traffic = trends.find((t) => t.term === trend)?.traffic ?? 0;
    const ageH = item.publishedAt ? (now.getTime() - item.publishedAt.getTime()) / 3_600_000 : 24;
    const hype =
      (SOURCE_WEIGHT[item.sourceId] ?? 0) +
      Math.min(buzz, 4) * 1.5 +
      // A search term itself only counts by its volume; a story that matches a trend gets a bonus on top.
      (trend ? (isTrendSource(item.sourceId) ? 0 : 2) + Math.min(Math.log10(Math.max(traffic, 1)) / 2, 3) : 0) +
      (ageH < 6 ? 2 : ageH < 24 ? 1 : 0);
    return { ...item, hype: Math.round(hype * 10) / 10, buzz, trend };
  });
  return ranked.sort((a, b) => b.hype - a.hype);
}
