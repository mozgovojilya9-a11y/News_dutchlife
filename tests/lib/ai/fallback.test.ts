import { describe, it, expect } from 'vitest';
import { withFallback } from '@/lib/ai/fallback';
import { RateLimitError, type AiProvider } from '@/lib/ai';

function fake(name: 'gemini' | 'groq', o: { chunks?: string[]; fail?: boolean; failAfterFirst?: boolean }): AiProvider {
  return {
    name,
    async json<T>() {
      if (o.fail) throw new RateLimitError();
      return { from: name } as T;
    },
    async text() {
      if (o.fail) throw new Error('down');
      return name;
    },
    async *stream() {
      if (o.fail) throw new RateLimitError();
      for (const [i, c] of (o.chunks ?? []).entries()) {
        if (o.failAfterFirst && i === 1) throw new Error('broke');
        yield c;
      }
    },
  };
}

const collect = async (it: AsyncIterable<string>) => {
  let s = '';
  for await (const c of it) s += c;
  return s;
};
const req = { system: 's', prompt: 'p', schema: {} };

describe('withFallback', () => {
  it('uses the primary when it works', async () => {
    const ai = withFallback(fake('gemini', { chunks: ['a', 'b'] }), fake('groq', { chunks: ['x'] }));
    expect(await collect(ai.stream(req))).toBe('ab');
    expect(await ai.json(req)).toEqual({ from: 'gemini' });
    expect(await ai.text(req)).toBe('gemini');
  });
  it('switches to the backup when the primary fails before replying', async () => {
    const ai = withFallback(fake('gemini', { fail: true }), fake('groq', { chunks: ['x', 'y'] }));
    expect(await collect(ai.stream(req))).toBe('xy');
    expect(await ai.json(req)).toEqual({ from: 'groq' });
    expect(await ai.text(req)).toBe('groq');
  });
  it('does not switch midway through a reply', async () => {
    const ai = withFallback(fake('gemini', { chunks: ['a', 'b'], failAfterFirst: true }), fake('groq', { chunks: ['x'] }));
    await expect(collect(ai.stream(req))).rejects.toThrow('broke');
  });
});
