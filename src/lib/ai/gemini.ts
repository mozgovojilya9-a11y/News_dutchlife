import { GoogleGenAI } from '@google/genai';
import { type AiProvider, parseJsonReply, toAiError } from './types';

let client: GoogleGenAI | undefined;
const ai = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }));
const model = () => process.env.GEMINI_MODEL || 'gemini-3.8-flash';

export const gemini: AiProvider = {
  name: 'gemini',
  async json<T>({ system, prompt, schema }: { system: string; prompt: string; schema: Record<string, unknown> }) {
    try {
      const res = await ai().models.generateContent({
        model: model(),
        contents: prompt,
        config: { systemInstruction: system, responseMimeType: 'application/json', responseJsonSchema: schema },
      });
      return parseJsonReply(res.text ?? '') as T;
    } catch (e) {
      throw toAiError(e);
    }
  },
  async *stream({ system, prompt }) {
    try {
      const res = await ai().models.generateContentStream({ model: model(), contents: prompt, config: { systemInstruction: system } });
      for await (const chunk of res) if (chunk.text) yield chunk.text;
    } catch (e) {
      throw toAiError(e);
    }
  },
  async text({ system, prompt }) {
    try {
      const res = await ai().models.generateContent({ model: model(), contents: prompt, config: { systemInstruction: system } });
      return res.text ?? '';
    } catch (e) {
      throw toAiError(e);
    }
  },
};
