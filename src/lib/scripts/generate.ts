import type { Db } from '@/db/client';
import type { ScriptLength } from '@/db/schema';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import { getTopic } from '@/lib/topics/queries';
import type { extractArticle } from '@/lib/topics/extract';
import { buildTopicContext, rawExcerptsFor } from './context';
import { parseScriptMarkup } from './markup';
import { buildScriptPrompt, type Style } from './prompt';
import { createScript } from './queries';

export const RATE_LIMIT_MSG = 'Лимит бесплатного ИИ исчерпан, попробуй через минуту';
export const SCRIPT_ID_RE = /<<<SCRIPT_ID:(\d+)>>>/;

type Deps = { db: Db; ai: AiProvider; extract: typeof extractArticle; style: Style };

export async function generateScriptResponse(deps: Deps, topicId: number, length: ScriptLength): Promise<Response> {
  const topic = await getTopic(deps.db, topicId);
  if (!topic) return new Response('Тема не найдена', { status: 404 });

  const context = await buildTopicContext(topic, await rawExcerptsFor(deps.db, topicId), deps.extract);
  const iterator = deps.ai.stream(buildScriptPrompt({ topic, context, length, style: deps.style }))[Symbol.asyncIterator]();

  let first: IteratorResult<string>;
  try {
    first = await iterator.next();
  } catch (e) {
    if (e instanceof RateLimitError) return new Response(RATE_LIMIT_MSG, { status: 429 });
    return new Response('ИИ не ответил, попробуй ещё раз', { status: 502 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let text = '';
      const push = (s: string) => {
        text += s;
        controller.enqueue(encoder.encode(s));
      };
      try {
        if (!first.done) push(first.value);
        for (let r = first; !r.done; ) {
          r = await iterator.next();
          if (!r.done) push(r.value);
        }
      } catch {
        controller.enqueue(encoder.encode('\n\n⚠️ Генерация оборвалась, сохранил то, что успело прийти.'));
      }
      const id = await createScript(deps.db, topicId, length, parseScriptMarkup(text, topic.unverified));
      controller.enqueue(encoder.encode(`\n<<<SCRIPT_ID:${id}>>>`));
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}
