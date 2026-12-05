import { inArray, eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { settings } from '@/db/schema';
import type { ProviderName } from '@/lib/ai';
import type { Style } from '@/lib/scripts/prompt';

async function setValue(db: Db, key: string, value: string) {
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

export async function getStyle(db: Db): Promise<Style> {
  const rows = await db.select().from(settings).where(inArray(settings.key, ['style_about', 'style_examples']));
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return { about: map.get('style_about') ?? '', examples: map.get('style_examples') ?? '' };
}

export async function saveStyle(db: Db, s: Style): Promise<void> {
  await setValue(db, 'style_about', s.about);
  await setValue(db, 'style_examples', s.examples);
}

export async function getProviderName(db: Db): Promise<ProviderName> {
  const [row] = await db.select().from(settings).where(eq(settings.key, 'ai_provider'));
  const v = row?.value ?? process.env.AI_PROVIDER;
  return v === 'groq' ? 'groq' : 'gemini';
}

export async function setProviderName(db: Db, name: ProviderName): Promise<void> {
  await setValue(db, 'ai_provider', name);
}
