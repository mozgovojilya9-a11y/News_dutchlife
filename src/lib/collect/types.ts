import type { Category } from '@/db/schema';

export type { Category };
export type SourceDef = { id: string; name: string; category: Category; kind: 'rss' | 'reddit'; url: string; subreddit?: string };
export type RawItemInput = { sourceId: string; category: Category; url: string; title: string; excerpt: string; publishedAt: Date | null };
export type FetchAllResult = { items: RawItemInput[]; errors: { sourceId: string; message: string }[] };
