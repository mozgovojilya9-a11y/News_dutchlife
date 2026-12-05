export type ProviderName = 'gemini' | 'groq';

export interface AiProvider {
  name: ProviderName;
  json<T>(o: { system: string; prompt: string; schema: Record<string, unknown> }): Promise<T>;
  stream(o: { system: string; prompt: string }): AsyncIterable<string>;
  text(o: { system: string; prompt: string }): Promise<string>;
}

export class RateLimitError extends Error {
  constructor(message = 'AI rate limit') {
    super(message);
    this.name = 'RateLimitError';
  }
}

export function toAiError(e: unknown): unknown {
  if (e instanceof RateLimitError) return e;
  const status = (e as { status?: unknown } | null)?.status;
  const message = e instanceof Error ? e.message : '';
  if (status === 429 || status === 'RESOURCE_EXHAUSTED' || /\b429\b|RESOURCE_EXHAUSTED|rate limit/i.test(message)) {
    return new RateLimitError(message || 'AI rate limit');
  }
  return e;
}

/** Wraps a JSON-ish model reply: strips ```json fences and parses. */
export function parseJsonReply(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}
