import { describe, it, expect } from 'vitest';
import { buildAssistantPrompt, MAX_MESSAGES, pageTarget, parseChat } from '@/lib/assistant/prompt';

const style = { about: '', examples: '' };

describe('buildAssistantPrompt', () => {
  it('includes the conversation, feed and open page', () => {
    const { system, prompt } = buildAssistantPrompt(
      [
        { role: 'user', content: 'Придумай хук' },
        { role: 'assistant', content: 'Вот хук' },
        { role: 'user', content: 'Ещё вариант' },
      ],
      { page: 'Тема: Кот-мэр', feed: [{ id: 1, title: 'Кот стал мэром', category: 'memes', score: 9, summary: 'Кота выбрали', angle: 'Сравнить с выборами в подъезде' }], style },
    );
    expect(system).toContain('Лёва');
    expect(system).toContain('не шутим');
    expect(system).toContain('[[тема:1]] [memes, 9/10] Кот стал мэром');
    expect(system).toContain('Идея подачи: Сравнить с выборами в подъезде');
    expect(system).toContain('Сейчас у автора открыто:\nТема: Кот-мэр');
    expect(prompt).toContain('Автор: Придумай хук\n\nЛёва: Вот хук\n\nАвтор: Ещё вариант');
  });

  it('adds the channel style when set', () => {
    const { system } = buildAssistantPrompt([{ role: 'user', content: 'x' }], { page: null, feed: [], style: { about: 'Мы смешные', examples: '' } });
    expect(system).toContain('Мы смешные');
    expect(system).not.toContain('Свежие темы');
  });
});

describe('parseChat', () => {
  it('accepts a valid chat ending with the user', () => {
    expect(parseChat({ messages: [{ role: 'user', content: ' привет ' }], path: '/topics/3' })).toEqual({
      messages: [{ role: 'user', content: 'привет' }],
      path: '/topics/3',
    });
  });
  it('rejects bad input', () => {
    expect(parseChat(null)).toBeNull();
    expect(parseChat({ messages: [] })).toBeNull();
    expect(parseChat({ messages: [{ role: 'system', content: 'x' }] })).toBeNull();
    expect(parseChat({ messages: [{ role: 'assistant', content: 'x' }] })).toBeNull();
  });
  it('keeps only the latest messages', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `m${i}` }));
    many.push({ role: 'user', content: 'last' });
    const r = parseChat({ messages: many })!;
    expect(r.messages).toHaveLength(MAX_MESSAGES);
    expect(r.messages.at(-1)!.content).toBe('last');
  });
});

describe('pageTarget', () => {
  it('finds topic and script ids', () => {
    expect(pageTarget('/topics/12')).toEqual({ kind: 'topic', id: 12 });
    expect(pageTarget('/scripts/5/prompter')).toEqual({ kind: 'script', id: 5 });
    expect(pageTarget('/topics/new')).toBeNull();
    expect(pageTarget('/')).toBeNull();
  });
});
