import { pgTable, pgEnum, serial, text, integer, boolean, timestamp, jsonb } from 'drizzle-orm/pg-core';
import type { ScriptDoc } from '@/lib/scripts/types';

export const categoryEnum = pgEnum('category', ['news', 'memes', 'trends']);
export const scriptLengthEnum = pgEnum('script_length', ['short', 'normal', 'long']);
export const scriptStatusEnum = pgEnum('script_status', ['draft', 'filmed', 'published']);

export const topics = pgTable('topics', {
  id: serial('id').primaryKey(),
  titleRu: text('title_ru').notNull(),
  summaryRu: text('summary_ru').notNull(),
  category: categoryEnum('category').notNull(),
  score: integer('score').notNull(),
  scoreReason: text('score_reason').notNull(),
  /** Funny angle for the video: the joke, the hook idea and what meme to show. */
  angleRu: text('angle_ru').notNull().default(''),
  /** The current trend or wide discussion the topic rides on (empty when none). */
  trendRu: text('trend_ru').notNull().default(''),
  serious: boolean('serious').notNull().default(false),
  sourceUrls: text('source_urls').array().notNull().default([]),
  custom: boolean('custom').notNull().default(false),
  authorNote: text('author_note'),
  contextText: text('context_text'),
  unverified: boolean('unverified').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const rawItems = pgTable('raw_items', {
  id: serial('id').primaryKey(),
  sourceId: text('source_id').notNull(),
  category: categoryEnum('category').notNull(),
  url: text('url').notNull().unique(),
  title: text('title').notNull(),
  excerpt: text('excerpt').notNull(),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow(),
  topicId: integer('topic_id').references(() => topics.id),
  processed: boolean('processed').notNull().default(false),
});

export const scripts = pgTable('scripts', {
  id: serial('id').primaryKey(),
  topicId: integer('topic_id').notNull().references(() => topics.id),
  length: scriptLengthEnum('length').notNull(),
  doc: jsonb('doc').$type<ScriptDoc>().notNull(),
  status: scriptStatusEnum('status').notNull().default('draft'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type Category = (typeof categoryEnum.enumValues)[number];
export type ScriptLength = (typeof scriptLengthEnum.enumValues)[number];
export type ScriptStatus = (typeof scriptStatusEnum.enumValues)[number];
export type Topic = typeof topics.$inferSelect;
export type Script = typeof scripts.$inferSelect;
