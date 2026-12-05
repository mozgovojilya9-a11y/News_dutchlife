'use server';

import { getDb } from '@/db/client';
import { saveStyle, setProviderName } from '@/lib/settings/queries';

export async function saveSettings(_prev: { ok?: boolean } | undefined, form: FormData): Promise<{ ok: boolean }> {
  const db = getDb();
  await saveStyle(db, { about: String(form.get('about') ?? ''), examples: String(form.get('examples') ?? '') });
  await setProviderName(db, form.get('provider') === 'groq' ? 'groq' : 'gemini');
  return { ok: true };
}
