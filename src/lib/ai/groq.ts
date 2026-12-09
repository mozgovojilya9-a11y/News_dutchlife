import Groq from 'groq-sdk';
import { type AiProvider, parseJsonReply, toAiError } from './types';

let client: Groq | undefined;
// One retry at most: on a rate limit the SDK would otherwise wait out `retry-after` silently.
const api = () => (client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, maxRetries: 1, timeout: 90_000 }));
const model = () => process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
/** gpt-oss "thinks" before answering (medium by default); chat and scripts don't need that, so use low. */
const fast = () => (model().startsWith('openai/gpt-oss') ? { reasoning_effort: 'low' as const } : {});
const msgs = (system: string, prompt: string) => [
  { role: 'system' as const, content: system },
  { role: 'user' as const, content: prompt },
];

export const groq: AiProvider = {
  name: 'groq',
  async json<T>({ system, prompt, schema }: { system: string; prompt: string; schema: Record<string, unknown> }) {
    try {
      const sys = `${system}\n\nОтветь ТОЛЬКО JSON-объектом по этой JSON Schema:\n${JSON.stringify(schema)}`;
      const res = await api().chat.completions.create({
        model: model(),
        messages: msgs(sys, prompt),
        response_format: { type: 'json_object' },
        // Low reasoning: several times fewer tokens, so collection stays inside the free per-minute limit.
        ...fast(),
      });
      return parseJsonReply(res.choices[0]?.message?.content ?? '') as T;
    } catch (e) {
      throw toAiError(e);
    }
  },
  async *stream({ system, prompt }) {
    try {
      const res = await api().chat.completions.create({ model: model(), messages: msgs(system, prompt), stream: true, ...fast() });
      for await (const chunk of res) {
        const t = chunk.choices[0]?.delta?.content;
        if (t) yield t;
      }
    } catch (e) {
      throw toAiError(e);
    }
  },
  async text({ system, prompt }) {
    try {
      const res = await api().chat.completions.create({ model: model(), messages: msgs(system, prompt), ...fast() });
      return res.choices[0]?.message?.content ?? '';
    } catch (e) {
      throw toAiError(e);
    }
  },
};
