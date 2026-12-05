'use server';

import { revalidatePath } from 'next/cache';
import { collectNow } from '@/lib/collect/collect-now';

export async function refreshFeed(): Promise<{ topicsCreated: number; rateLimited: boolean }> {
  const r = await collectNow();
  revalidatePath('/');
  return { topicsCreated: r.topicsCreated, rateLimited: r.rateLimited };
}
