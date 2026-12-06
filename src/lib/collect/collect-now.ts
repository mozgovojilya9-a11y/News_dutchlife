import { getDb } from '@/db/client';
import { getProvider, type AiProvider } from '@/lib/ai';
import { fetchAll } from './fetch-feed';
import { runCollect, type CollectReport } from './run';
import { SOURCES } from './sources';
import { getProviderName } from '@/lib/settings/queries';

/** Production wiring of runCollect, with timing logs for each slow stage. */
export async function collectNow(): Promise<CollectReport> {
  const start = Date.now();
  const at = () => `${((Date.now() - start) / 1000).toFixed(1)}s`;
  const db = getDb();
  const ai = getProvider(await getProviderName(db));
  console.log(`[collect] ${at()} provider=${ai.name}`);
  const timedAi: AiProvider = {
    ...ai,
    json: async (req) => {
      const t = Date.now();
      try {
        return await ai.json(req);
      } finally {
        console.log(`[collect] ${at()} ai.json took ${((Date.now() - t) / 1000).toFixed(1)}s`);
      }
    },
  };
  const timedFetchAll: typeof fetchAll = async (sources) => {
    const r = await fetchAll(sources);
    console.log(`[collect] ${at()} fetched ${r.items.length} items, ${r.errors.length} source errors`);
    return r;
  };
  const report = await runCollect({ db, ai: timedAi, fetchAll: timedFetchAll, sources: SOURCES });
  console.log(`[collect] ${at()} done`, JSON.stringify(report));
  return report;
}
