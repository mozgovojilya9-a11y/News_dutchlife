import type { AiProvider } from './types';

/**
 * Uses `primary`, and if it fails before producing anything, asks `backup` instead.
 * A stream that already started is not switched midway, so the reply never mixes two models.
 */
export function withFallback(primary: AiProvider, backup: AiProvider): AiProvider {
  return {
    name: primary.name,
    async json(o) {
      try {
        return await primary.json(o);
      } catch {
        console.warn(`[ai] ${primary.name} failed, using ${backup.name}`);
        return backup.json(o);
      }
    },
    async text(o) {
      try {
        return await primary.text(o);
      } catch {
        console.warn(`[ai] ${primary.name} failed, using ${backup.name}`);
        return backup.text(o);
      }
    },
    async *stream(o) {
      const it = primary.stream(o)[Symbol.asyncIterator]();
      let first: IteratorResult<string>;
      try {
        first = await it.next();
      } catch {
        console.warn(`[ai] ${primary.name} failed, using ${backup.name}`);
        yield* backup.stream(o);
        return;
      }
      if (first.done) return;
      yield first.value;
      for (let r = await it.next(); !r.done; r = await it.next()) yield r.value;
    },
  };
}
