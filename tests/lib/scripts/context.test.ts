import { describe, it, expect } from 'vitest';
import { buildTopicContext } from '@/lib/scripts/context';
import type { Topic } from '@/db/schema';

const topic = (o: Partial<Topic> = {}): Topic => ({
  id: 1, titleRu: 'T', summaryRu: 'S', category: 'news', score: 5, scoreReason: '', angleRu: '', serious: false,
  sourceUrls: ['https://a.test/1', 'https://a.test/2', 'https://a.test/3', 'https://a.test/4'], custom: false,
  authorNote: null, contextText: null, unverified: false, createdAt: new Date(), ...o,
});

describe('buildTopicContext', () => {
  it('uses stored context for custom topics', async () => {
    const r = await buildTopicContext(topic({ custom: true, contextText: 'Со слов автора: кот' }), [], async () => null);
    expect(r).toBe('Со слов автора: кот');
  });
  it('reads up to 3 articles', async () => {
    const seen: string[] = [];
    const r = await buildTopicContext(topic(), ['ex'], async (u) => {
      seen.push(u);
      return { title: `T${u.slice(-1)}`, text: `body ${u}` };
    });
    expect(seen).toHaveLength(3);
    expect(r).toContain('body https://a.test/1');
    expect(r).toContain('https://a.test/1');
  });
  it('falls back to excerpts when no article is readable', async () => {
    const r = await buildTopicContext(topic(), ['Отрывок один', 'Отрывок два'], async () => null);
    expect(r).toContain('Отрывок один');
    expect(r).toContain('Отрывок два');
  });
  it('falls back to the summary when nothing else exists', async () => {
    const r = await buildTopicContext(topic({ summaryRu: 'Только пересказ' }), [], async () => null);
    expect(r).toContain('Только пересказ');
  });
});
