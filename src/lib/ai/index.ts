import { gemini } from './gemini';
import { groq } from './groq';
import { withFallback } from './fallback';
import type { AiProvider, ProviderName } from './types';

export { RateLimitError, toAiError, parseJsonReply } from './types';
export type { AiProvider, ProviderName } from './types';

export function getProvider(name?: ProviderName): AiProvider {
  const chosen = name ?? (process.env.AI_PROVIDER === 'groq' ? 'groq' : 'gemini');
  const primary = chosen === 'groq' ? groq : gemini;
  const backup = chosen === 'groq' ? gemini : groq;
  const backupKey = chosen === 'groq' ? process.env.GEMINI_API_KEY : process.env.GROQ_API_KEY;
  // With both keys set, a failing provider (limit, outage) is replaced by the other one automatically.
  return backupKey ? withFallback(primary, backup) : primary;
}
