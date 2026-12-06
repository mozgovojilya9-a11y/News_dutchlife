import { describe, it, expect } from 'vitest';
import { buildScriptPrompt, LENGTH_SECONDS } from '@/lib/scripts/prompt';
import type { Topic } from '@/db/schema';

const topic = (o: Partial<Topic> = {}): Topic => ({
  id: 1, titleRu: 'Кот-мэр', summaryRu: 'Кота выбрали мэром.', category: 'news', score: 9, scoreReason: '', angleRu: '', serious: false,
  sourceUrls: ['https://bbc.com/a'], custom: false, authorNote: null, contextText: null, unverified: false, createdAt: new Date(), ...o,
});
const noStyle = { about: '', examples: '' };

describe('buildScriptPrompt', () => {
  it('uses the requested length', () => {
    expect(LENGTH_SECONDS).toEqual({ short: 30, normal: 60, long: 90 });
    expect(buildScriptPrompt({ topic: topic(), context: 'ctx', length: 'long', style: noStyle }).prompt).toContain('90');
  });
  it('forbids jokes for serious topics', () => {
    expect(buildScriptPrompt({ topic: topic({ serious: true }), context: 'c', length: 'normal', style: noStyle }).system).toContain('Без шуток');
  });
  it('does not add the serious rule for normal topics', () => {
    expect(buildScriptPrompt({ topic: topic(), context: 'c', length: 'normal', style: noStyle }).system).not.toContain('Без шуток');
  });
  it('includes the style when set', () => {
    const { system } = buildScriptPrompt({ topic: topic(), context: 'c', length: 'normal', style: { about: 'Мы два брата из Харькова', examples: 'Пример раз' } });
    expect(system).toContain('О нас');
    expect(system).toContain('Мы два брата из Харькова');
    expect(system).toContain('Пример раз');
  });
  it('omits empty style blocks', () => {
    expect(buildScriptPrompt({ topic: topic(), context: 'c', length: 'normal', style: noStyle }).system).not.toContain('О нас');
  });
  it('asks to mark author-provided facts for unverified topics', () => {
    expect(buildScriptPrompt({ topic: topic({ unverified: true }), context: 'c', length: 'normal', style: noStyle }).system).toContain('со слов автора');
  });
  it('puts the context and source urls into the prompt', () => {
    const { prompt } = buildScriptPrompt({ topic: topic(), context: 'Кот по имени Стаббс', length: 'normal', style: noStyle });
    expect(prompt).toContain('Кот по имени Стаббс');
    expect(prompt).toContain('https://bbc.com/a');
  });
  it('defines the markup format and the insert marker', () => {
    const { system } = buildScriptPrompt({ topic: topic(), context: 'c', length: 'normal', style: noStyle });
    expect(system).toContain('## ХУК');
    expect(system).toContain('## ИСТОЧНИКИ');
    expect(system).toContain('[ВСТАВКА:');
  });
});

import { buildBlockRegenPrompt } from '@/lib/scripts/prompt';
import type { ScriptDoc } from '@/lib/scripts/types';

const regenDoc: ScriptDoc = {
  blocks: [
    { kind: 'hook', timing: '0–3 с', text: 'Старый хук' },
    { kind: 'body', timing: '3–40 с', text: 'Тело про кота' },
    { kind: 'cta', timing: '52–60 с', text: 'А вы?' },
  ],
  caption: '', hashtags: [], sources: [], unverified: false,
};

describe('buildBlockRegenPrompt', () => {
  it('shows the other blocks as context and asks only for the new block text', () => {
    const { system, prompt } = buildBlockRegenPrompt({ doc: regenDoc, index: 0, topic: topic(), context: 'ctx', style: noStyle });
    expect(prompt).toContain('Тело про кота');
    expect(prompt).toContain('А вы?');
    expect(prompt).toContain('>>> ХУК');
    expect(system).toContain('только новый текст этого блока');
  });
  it('keeps the serious rule', () => {
    expect(buildBlockRegenPrompt({ doc: regenDoc, index: 1, topic: topic({ serious: true }), context: 'c', style: noStyle }).system).toContain('Без шуток');
  });
});

describe('buildScriptPrompt angle', () => {
  it('passes the editor angle when present', () => {
    expect(buildScriptPrompt({ topic: topic({ angleRu: 'Сравнить с котом Шрёдингера' }), context: 'c', length: 'normal', style: noStyle }).prompt).toContain('Сравнить с котом Шрёдингера');
    expect(buildScriptPrompt({ topic: topic(), context: 'c', length: 'normal', style: noStyle }).prompt).not.toContain('Идея подачи');
  });
});
