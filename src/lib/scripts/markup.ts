import type { BlockKind, ScriptBlock, ScriptDoc } from './types';

const BLOCK_TITLES: Record<BlockKind, string> = { hook: 'ХУК', body: 'СУТЬ', punch: 'ПАНЧ', cta: 'ПРИЗЫВ' };
const KIND_BY_TITLE: Record<string, BlockKind> = { ХУК: 'hook', СУТЬ: 'body', ПАНЧ: 'punch', ПРИЗЫВ: 'cta' };

type Section = { title: string; timing: string; lines: string[] };

function splitSections(text: string): { preamble: string[]; sections: Section[] } {
  const preamble: string[] = [];
  const sections: Section[] = [];
  for (const line of text.replace(/\r\n/g, '\n').split('\n')) {
    const m = /^\s*#{2,}\s*([^|]*?)\s*(?:\|\s*(.*?))?\s*$/.exec(line);
    if (m) {
      sections.push({ title: m[1].trim().toUpperCase(), timing: (m[2] ?? '').trim(), lines: [] });
    } else if (sections.length) {
      sections[sections.length - 1].lines.push(line);
    } else {
      preamble.push(line);
    }
  }
  return { preamble, sections };
}

const joinLines = (lines: string[]) => lines.join('\n').trim();

export function parseScriptMarkup(text: string, unverified: boolean): ScriptDoc {
  const { preamble, sections } = splitSections(text);
  const doc: ScriptDoc = { blocks: [], caption: '', hashtags: [], sources: [], unverified };

  for (const s of sections) {
    const body = joinLines(s.lines);
    if (s.title === 'ПОДПИСЬ') doc.caption = body;
    else if (s.title === 'ХЭШТЕГИ') doc.hashtags = parseHashtags(body);
    else if (s.title === 'ИСТОЧНИКИ')
      doc.sources = s.lines
        .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
        .filter(Boolean)
        .map((l) => {
          const i = l.lastIndexOf('|');
          return i === -1 ? { title: l, url: '' } : { title: l.slice(0, i).trim(), url: l.slice(i + 1).trim() };
        });
    else if (body) doc.blocks.push({ kind: KIND_BY_TITLE[s.title] ?? 'body', timing: s.timing, text: body });
  }

  const pre = joinLines(preamble);
  if (pre) {
    const firstBody = doc.blocks.find((b) => b.kind === 'body');
    if (firstBody) firstBody.text = `${pre}\n${firstBody.text}`;
    else {
      const hookIdx = doc.blocks.findIndex((b) => b.kind === 'hook');
      doc.blocks.splice(hookIdx + 1, 0, { kind: 'body', timing: '', text: pre });
    }
  }
  return doc;
}

const header = (b: ScriptBlock) => `## ${BLOCK_TITLES[b.kind]}${b.timing ? ` | ${b.timing}` : ''}`;

export function formatScriptForCopy(doc: ScriptDoc): string {
  const out: string[] = [];
  for (const b of doc.blocks) out.push(header(b), b.text);
  if (doc.caption) out.push('## ПОДПИСЬ', doc.caption);
  if (doc.hashtags.length) out.push('## ХЭШТЕГИ', doc.hashtags.join(' '));
  if (doc.sources.length) out.push('## ИСТОЧНИКИ', ...doc.sources.map((s) => (s.url ? `- ${s.title} | ${s.url}` : `- ${s.title}`)));
  return out.join('\n');
}


/** Cleans a single-block AI reply: drops a leading markdown header and wrapping quotes. */
export function cleanBlockReply(raw: string): string {
  const text = raw.replace(/^\s*#{1,}[^\n]*\n/, '').trim();
  const m = /^["«]([\s\S]*)["»]$/.exec(text);
  return (m ? m[1] : text).trim();
}

export function parseHashtags(raw: string): string[] {
  return raw
    .split(/[\s,]+/)
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));
}
