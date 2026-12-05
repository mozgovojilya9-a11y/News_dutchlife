import { gemini } from './gemini';
import { groq } from './groq';
import type { AiProvider, ProviderName } from './types';

export { RateLimitError, toAiError, parseJsonReply } from './types';
export type { AiProvider, ProviderName } from './types';

export function getProvider(name?: ProviderName): AiProvider {
  const chosen = name ?? (process.env.AI_PROVIDER === 'groq' ? 'groq' : 'gemini');
  return chosen === 'groq' ? groq : gemini;
}
