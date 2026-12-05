import type { ScriptDoc } from '@/lib/scripts/types';

/** Spoken paragraphs only: no [ВСТАВКА: …] markers, timings, caption, hashtags or sources. */
export function toPrompterText(doc: ScriptDoc): string[] {
  return doc.blocks.flatMap((b) =>
    b.text
      .replace(/\[ВСТАВКА:[^\]]*\]/g, ' ')
      .split(/\n\s*\n/)
      .map((p) =>
        p
          .split('\n')
          .map((l) => l.replace(/[ \t]+/g, ' ').trim())
          .filter(Boolean)
          .join('\n'),
      )
      .filter(Boolean),
  );
}
