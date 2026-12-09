import type { SourceDef } from './types';

// Lemmy — открытый аналог Reddit с публичными RSS (Reddit без ключа API больше не отдаёт ленты).
const lemmy = (community: string, category: SourceDef['category']): SourceDef => ({
  id: `lemmy_${community}`,
  name: `Lemmy c/${community}`,
  category,
  kind: 'rss',
  url: `https://lemmy.world/feeds/c/${community}.xml?sort=Hot`,
});

const reddit = (sub: string, category: SourceDef['category']): SourceDef => ({
  id: `reddit_${sub.toLowerCase()}`,
  name: `r/${sub}`,
  category,
  kind: 'reddit',
  url: `https://www.reddit.com/r/${sub}`,
  subreddit: sub,
});

// Проверено 2026-12-09. Reddit работает только с REDDIT_CLIENT_ID/SECRET. Никаких российских государственных и провластных СМИ.
export const SOURCES: SourceDef[] = [
  { id: 'bbc_world', name: 'BBC World', category: 'news', kind: 'rss', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { id: 'guardian_world', name: 'The Guardian World', category: 'news', kind: 'rss', url: 'https://www.theguardian.com/world/rss' },
  { id: 'npr_world', name: 'NPR World', category: 'news', kind: 'rss', url: 'https://feeds.npr.org/1004/rss.xml' },
  { id: 'ap', name: 'AP (feedx)', category: 'news', kind: 'rss', url: 'https://feedx.net/rss/ap.xml' },
  { id: 'bbc_ru', name: 'BBC Русская служба', category: 'news', kind: 'rss', url: 'https://feeds.bbci.co.uk/russian/rss.xml' },
  { id: 'dw_ru', name: 'DW на русском', category: 'news', kind: 'rss', url: 'https://rss.dw.com/rdf/rss-ru-all' },
  { id: 'meduza', name: 'Meduza', category: 'news', kind: 'rss', url: 'https://meduza.io/rss/all' },
  { id: 'pravda_ua_ru', name: 'Украинская правда (рус.)', category: 'news', kind: 'rss', url: 'https://www.pravda.com.ua/rus/rss/' },
  reddit('worldnews', 'news'),
  reddit('nottheonion', 'news'),
  reddit('memes', 'memes'),
  reddit('OutOfTheLoop', 'memes'),
  reddit('interestingasfuck', 'trends'),
  lemmy('memes', 'memes'),
  lemmy('funny', 'memes'),
  lemmy('nottheonion', 'news'),
  { id: 'sky_strange', name: 'Sky News — Strange', category: 'news', kind: 'rss', url: 'https://feeds.skynews.com/feeds/rss/strange.xml' },
  { id: 'boredpanda', name: 'Bored Panda', category: 'trends', kind: 'rss', url: 'https://www.boredpanda.com/feed/' },
  { id: 'kym_news', name: 'Know Your Meme — новости', category: 'memes', kind: 'rss', url: 'https://knowyourmeme.com/newsfeed.rss' },
  { id: 'kym_memes', name: 'Know Your Meme — мемы', category: 'memes', kind: 'rss', url: 'https://knowyourmeme.com/memes.rss' },
  { id: 'dailydot', name: 'Daily Dot — интернет-культура и TikTok', category: 'trends', kind: 'rss', url: 'https://www.dailydot.com/feed/' },
  { id: 'indy100', name: 'indy100 — вирусное', category: 'trends', kind: 'rss', url: 'https://www.indy100.com/rss' },
  { id: 'dexerto', name: 'Dexerto — стримеры, игры, интернет', category: 'trends', kind: 'rss', url: 'https://www.dexerto.com/feed/' },
  { id: 'nu_opmerkelijk', name: 'NU.nl — Opmerkelijk', category: 'news', kind: 'rss', url: 'https://www.nu.nl/rss/Opmerkelijk' },
  { id: 'ad_bizar', name: 'AD — Bizar', category: 'news', kind: 'rss', url: 'https://www.ad.nl/bizar/rss.xml' },
  { id: 'gtrends_ua', name: 'Google Trends UA', category: 'trends', kind: 'rss', url: 'https://trends.google.com/trending/rss?geo=UA' },
  { id: 'gtrends_us', name: 'Google Trends US', category: 'trends', kind: 'rss', url: 'https://trends.google.com/trending/rss?geo=US' },
  { id: 'gtrends_nl', name: 'Google Trends NL', category: 'trends', kind: 'rss', url: 'https://trends.google.com/trending/rss?geo=NL' },
  { id: 'gtrends_gb', name: 'Google Trends GB', category: 'trends', kind: 'rss', url: 'https://trends.google.com/trending/rss?geo=GB' },
];
