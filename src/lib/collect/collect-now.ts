import { getDb } from '@/db/client';
import { getProvider } from '@/lib/ai';
import { fetchAll } from './fetch-feed';
import { runCollect, type CollectReport } from './run';
import { SOURCES } from './sources';
import { getProviderName } from '@/lib/settings/queries';

/** Production wiring of runCollect. */
export async function collectNow(): Promise<CollectReport> {
  const db = getDb();
  return runCollect({ db, ai: getProvider(await getProviderName(db)), fetchAll, sources: SOURCES });
}
