import { describe, it, expect, afterEach } from 'vitest';
import { toAiError, RateLimitError, getProvider } from '@/lib/ai';

describe('toAiError', () => {
  it('maps status 429 to RateLimitError', () => {
    expect(toAiError({ status: 429 })).toBeInstanceOf(RateLimitError);
  });
  it('maps a 429 message to RateLimitError', () => {
    expect(toAiError(new Error('x [429 Too Many Requests]'))).toBeInstanceOf(RateLimitError);
  });
  it('maps RESOURCE_EXHAUSTED to RateLimitError', () => {
    expect(toAiError({ status: 'RESOURCE_EXHAUSTED' })).toBeInstanceOf(RateLimitError);
  });
  it('passes other errors through unchanged', () => {
    const e = { status: 500 };
    expect(toAiError(e)).toBe(e);
  });
});

describe('getProvider', () => {
  const prev = process.env.AI_PROVIDER;
  afterEach(() => {
    process.env.AI_PROVIDER = prev;
  });
  it('returns providers with json/stream/text', () => {
    for (const name of ['gemini', 'groq'] as const) {
      const p = getProvider(name);
      expect(p.name).toBe(name);
      expect(typeof p.json).toBe('function');
      expect(typeof p.stream).toBe('function');
      expect(typeof p.text).toBe('function');
    }
  });
  it('defaults to gemini', () => {
    delete process.env.AI_PROVIDER;
    expect(getProvider().name).toBe('gemini');
  });
  it('honours AI_PROVIDER=groq', () => {
    process.env.AI_PROVIDER = 'groq';
    expect(getProvider().name).toBe('groq');
  });
});
