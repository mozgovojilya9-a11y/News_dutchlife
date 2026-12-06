import { describe, it, expect } from 'vitest';
import { eq } from 'drizzle-orm';
import { createTestDb } from '@/db/test-db';
import { scripts, topics } from '@/db/schema';
import { extractScript, saveChatScript, titleFromQuestion } from '@/lib/assistant/save';

const REPLY = `Держи вариант!

## ХУК | 0–3 с
Кот стал мэром.
## СУТЬ | 3–40 с
Да, реально. [ВСТАВКА: мем с котом]
## ПРИЗЫВ | 52–60 с
А вы бы проголосовали?
## ХЭШТЕГИ
#кот #мэр`;

describe('extractScript', () => {
  it('cuts the chatter before the script', () => {
    expect(extractScript(REPLY)!.startsWith('## ХУК')).toBe(true);
  });
  it('returns null when there is no full script', () => {
    expect(extractScript('Вот идея: начни с хука')).toBeNull();
    expect(extractScript('## ХУК\nтолько хук')).toBeNull();
  });
});

describe('titleFromQuestion', () => {
  it('shortens long questions', () => {
    expect(titleFromQuestion('')).toBe('Идея от Лёвы');
    expect(titleFromQuestion('а'.repeat(200))).toHaveLength(88);
  });
});

describe('saveChatScript', () => {
  it('creates an unverified own topic when nothing is open', async () => {
    const db = await createTestDb();
    const r = await saveChatScript(db, { reply: REPLY, path: '/', question: 'Напиши про кота-мэра' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [s] = await db.select().from(scripts).where(eq(scripts.id, r.scriptId));
    expect(s.doc.blocks.map((b) => b.kind)).toEqual(['hook', 'body', 'cta']);
    expect(s.doc.blocks[0].text).toBe('Кот стал мэром.');
    expect(s.doc.hashtags).toEqual(['#кот', '#мэр']);
    const [t] = await db.select().from(topics).where(eq(topics.id, s.topicId));
    expect(t).toMatchObject({ titleRu: 'Напиши про кота-мэра', custom: true, unverified: true });
  });

  it('attaches to the open topic', async () => {
    const db = await createTestDb();
    const [t] = await db.insert(topics).values({ titleRu: 'Кот', summaryRu: 's', category: 'memes', score: 8, scoreReason: '', sourceUrls: [] }).returning();
    const r = await saveChatScript(db, { reply: REPLY, path: `/topics/${t.id}`, question: 'x' });
    if (!r.ok) throw new Error(r.error);
    const [s] = await db.select().from(scripts).where(eq(scripts.id, r.scriptId));
    expect(s.topicId).toBe(t.id);
    expect(s.doc.unverified).toBe(false);
    expect(await db.select().from(topics)).toHaveLength(1);
  });

  it('refuses a reply without a script', async () => {
    const db = await createTestDb();
    expect(await saveChatScript(db, { reply: 'просто совет', path: '/', question: '' })).toEqual({ ok: false, error: 'В этом ответе нет сценария' });
  });
});
