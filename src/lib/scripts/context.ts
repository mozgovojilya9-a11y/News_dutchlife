import { eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { rawItems, type Topic } from '@/db/schema';
import type { extractArticle } from '@/lib/topics/extract';

const MAX_ARTICLES = 3;
const MAX_PER_ARTICLE = 4000;

export async function buildTopicContext(topic: Topic, rawExcerpts: string[], extract: typeof extractArticle): Promise<string> {
  if (topic.custom && topic.contextText) return topic.contextText;

  const urls = topic.sourceUrls.slice(0, MAX_ARTICLES);
  const articles = await Promise.all(urls.map((u) => extract(u)));
  const parts = articles.flatMap((a, i) => (a ? [`[${a.title || urls[i]}] (${urls[i]})\n${a.text.slice(0, MAX_PER_ARTICLE)}`] : []));
  if (parts.length) return parts.join('\n\n');

  const excerpts = rawExcerpts.filter((e) => e.trim());
  if (excerpts.length) return excerpts.map((e) => `- ${e}`).join('\n');
  return topic.summaryRu;
}

export async function rawExcerptsFor(db: Db, topicId: number): Promise<string[]> {
  const rows = await db.select({ title: rawItems.title, excerpt: rawItems.excerpt }).from(rawItems).where(eq(rawItems.topicId, topicId));
  return rows.map((r) => (r.excerpt ? `${r.title}: ${r.excerpt}` : r.title));
}
