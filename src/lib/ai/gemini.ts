import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { type AiProvider, parseJsonReply, toAiError } from './types';

let client: GoogleGenAI | undefined;
const ai = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
const model = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';
// Gemini 3 thinks at HIGH by default, which delays the first word by tens of seconds.
// Jokes and scripts don't need deep reasoning, so LOW is the default; GEMINI_THINKING can override it.
const thinkingConfig = () => {
  const level = (process.env.GEMINI_THINKING || 'LOW').toUpperCase();
  return { thinkingLevel: (level in ThinkingLevel ? level : 'LOW') as ThinkingLevel };
};

export const gemini: AiProvider = {
  name: 'gemini',
  async json<T>({ system, prompt, schema }: { system: string; prompt: string; schema: Record<string, unknown> }) {
    try {
      const res = await ai().models.generateContent({
        model: model(),
        contents: prompt,
        config: { systemInstruction: system, responseMimeType: 'application/json', responseJsonSchema: schema, thinkingConfig: thinkingConfig() },
      });
      return parseJsonReply(res.text ?? '') as T;
    } catch (e) {
      throw toAiError(e);
    }
  },
  async *stream({ system, prompt }) {
    try {
      const t = Date.now();
      const res = await ai().models.generateContentStream({ model: model(), contents: prompt, config: { systemInstruction: system, thinkingConfig: thinkingConfig() } });
      let first = true;
      for await (const chunk of res) {
        if (first) {
          first = false;
          console.log(`[gemini] ${model()} first chunk after ${Date.now() - t}ms`);
        }
        if (chunk.text) yield chunk.text;
      }
    } catch (e) {
      throw toAiError(e);
    }
  },
  async text({ system, prompt }) {
    try {
      const res = await ai().models.generateContent({ model: model(), contents: prompt, config: { systemInstruction: system, thinkingConfig: thinkingConfig() } });
      return res.text ?? '';
    } catch (e) {
      throw toAiError(e);
    }
  },
};
