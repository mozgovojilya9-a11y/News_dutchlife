import type { Db } from '@/db/client';
import type { Topic } from '@/db/schema';
import { RateLimitError, type AiProvider } from '@/lib/ai';
import { formatScriptForCopy } from '@/lib/scripts/markup';
import type { Style } from '@/lib/scripts/prompt';
import { getScript } from '@/lib/scripts/queries';
import { getTopic, listFeedTopics } from '@/lib/topics/queries';
import { RATE_LIMIT_MSG } from '@/lib/scripts/generate';
import { rawExcerptsFor } from '@/lib/scripts/context';
import { buildAssistantPrompt, pageTarget, type AssistantContext, type ChatMessage } from './prompt';

const FEED_FOR_ASSISTANT = 15;
const MAX_SOURCE_CHARS = 3000;

/** What the sources say about the topic (stored text only, no page downloads, so the reply stays fast). */
async function sourceFacts(db: Db, t: Topic): Promise<string> {
  const text = t.custom && t.contextText ? t.contextText : (await rawExcerptsFor(db, t.id)).join('\n');
  return text ? `Что пишут источники (факты бери только отсюда):\n${text.slice(0, MAX_SOURCE_CHARS)}` : '';
}

function describeTopic(t: Topic): string {
  return [
    `Тема: ${t.titleRu}${t.serious ? ' (серьёзная тема — без шуток)' : ''}`,
    `Кратко: ${t.summaryRu}`,
    t.angleRu ? `Идея подачи: ${t.angleRu}` : '',
    t.trendRu ? `На волне: ${t.trendRu}` : '',
    t.unverified ? 'Факты не проверены, известны со слов автора.' : '',
    t.sourceUrls.length ? `Источники: ${t.sourceUrls.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Loads what the assistant should know: the open topic or script, fresh feed topics and the channel style. */
export async function loadAssistantContext(db: Db, path: string, style: Style): Promise<AssistantContext> {
  const target = pageTarget(path);
  let page: string | null = null;
  if (target?.kind === 'topic') {
    const t = await getTopic(db, target.id);
    if (t) page = [describeTopic(t), await sourceFacts(db, t)].filter(Boolean).join('\n\n');
  } else if (target?.kind === 'script') {
    const s = await getScript(db, target.id);
    if (s) page = [describeTopic(s.topic), await sourceFacts(db, s.topic), `Сценарий по этой теме:\n${formatScriptForCopy(s.doc)}`].filter(Boolean).join('\n\n');
  }
  const feed = (await listFeedTopics(db, { showSerious: false }))
    .slice(0, FEED_FOR_ASSISTANT)
    .map((t) => ({ id: t.id, title: t.titleRu, category: t.category, score: t.score, summary: t.summaryRu, angle: t.angleRu, trend: t.trendRu }));
  return { page, feed, style };
}

/** Streams the assistant's reply as plain text. Errors before the first chunk become 429/502 responses. */
export async function assistantResponse(ai: AiProvider, messages: ChatMessage[], ctx: AssistantContext): Promise<Response> {
  const iterator = ai.stream(buildAssistantPrompt(messages, ctx))[Symbol.asyncIterator]();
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
      try {
        if (!first.done) controller.enqueue(encoder.encode(first.value));
        for (let r = first; !r.done; ) {
          r = await iterator.next();
          if (!r.done) controller.enqueue(encoder.encode(r.value));
        }
      } catch {
        controller.enqueue(encoder.encode('\n\n⚠️ Ответ оборвался, спроси ещё раз.'));
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' } });
}
