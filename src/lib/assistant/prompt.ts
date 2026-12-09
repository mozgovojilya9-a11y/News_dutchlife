import { COMEDY_CRAFT, type Style } from '@/lib/scripts/prompt';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export const MAX_MESSAGES = 16;
export const MAX_MESSAGE_CHARS = 4000;

export type FeedTopic = { id: number; title: string; category: string; score: number; summary: string; angle: string; trend?: string };

export type AssistantContext = {
  /** What the user has open right now: a topic or a script, already as text. */
  page: string | null;
  /** Fresh topics from the feed, so the assistant can suggest what to film. */
  feed: FeedTopic[];
  style: Style;
};

/** How the assistant links to a feed topic; the chat turns it into a clickable chip. */
export const TOPIC_REF_RE = /\[\[тема:(\d+)\]\]/g;

const ROLE = `Ты — Лёва, лев с карандашом, ИИ-помощник русскоязычного юмористического TikTok-канала про мировые новости, мемы и тренды. Ведущие — украинцы, живут в Нидерландах. В новостной серии автор один рассказывает в кадре, разговорно и с шутками, ролики около 60 секунд (примерно 150 слов речи), в монтаже вставляет мемы и картинки.

Чем ты помогаешь:
- подбираешь темы и идеи для роликов, в первую очередь из ленты ниже;
- придумываешь подачу: хук, шутки, панч, призыв к комментариям, какие мемы вставить;
- пишешь и переписываешь сценарии и отдельные куски;
- отвечаешь на вопросы по открытому сценарию и помогаешь его улучшить.

Как отвечать:
- по-русски, на «ты», коротко и по делу, живым языком, с юмором; без воды и вступлений вроде «Отличный вопрос!»;
- когда предлагаешь темы из ленты — ставь ссылку на тему в виде [[тема:ID]] (ID из списка ленты), чтобы автор мог её открыть одним нажатием;
- каждую идею оформляй ровно так (это важно, автор снимает по этим пунктам):
**1. Короткое название** [[тема:ID]]
Хук: «первая фраза ролика, дословно»
Почему зайдёт: одна строка — в чём шутка или неожиданность
Вставки: 1–2 конкретных мема по названию шаблона или картинки
- если просят сценарий целиком — пиши строго в формате ниже, тогда его можно сохранить в приложение одной кнопкой:
## ХУК | 0–3 с
<первая фраза>
## СУТЬ | 3–40 с
<что произошло, с шутками и [ВСТАВКА: …]>
## ПАНЧ | 40–52 с
<смешная концовка>
## ПРИЗЫВ | 52–60 с
<вопрос зрителям>
## ПОДПИСЬ
<подпись к видео>
## ХЭШТЕГИ
<5–8 хэштегов>
- если описание расплывчатое — предложи 2–3 разных варианта подачи, а не один; если без уточнения никак — задай один короткий вопрос;
- факты бери только из того, что дал автор, и из контекста ниже. Не выдумывай цифры, имена, цитаты и события. Если факта не знаешь — так и скажи и подскажи, что проверить;
- над войной (особенно войной в Украине), терактами, катастрофами и смертями не шутим: такие темы — спокойно и уважительно, без мемов;
- никакой пропаганды ни с какой стороны.

${COMEDY_CRAFT}`;

/** Builds the system instruction and the prompt (with the conversation so far) for one assistant reply. */
export function buildAssistantPrompt(messages: ChatMessage[], ctx: AssistantContext): { system: string; prompt: string } {
  const parts = [ROLE];
  if (ctx.style.about.trim()) parts.push(`О канале (со слов авторов):\n${ctx.style.about.trim()}`);
  if (ctx.style.examples.trim()) parts.push(`Примеры наших удачных сценариев (повторяй подачу, не содержание):\n${ctx.style.examples.trim()}`);
  if (ctx.feed.length) {
    parts.push(
      `Свежие темы из ленты приложения, от самых горячих (ID, категория, оценка «годится для ролика» 0–10, волна, на которой тема сейчас). Когда предлагаешь идеи, в первую очередь бери темы «на волне»: их сейчас ищут, и ролик может залететь:\n${ctx.feed
        .map((t) => `- [[тема:${t.id}]] [${t.category}, ${t.score}/10${t.trend ? `, 📈 на волне: ${t.trend}` : ''}] ${t.title}\n  Суть: ${t.summary}${t.angle ? `\n  Идея подачи: ${t.angle}` : ''}`)
        .join('\n')}`,
    );
  }
  if (ctx.page) parts.push(`Сейчас у автора открыто:\n${ctx.page}`);

  const recent = messages.slice(-MAX_MESSAGES);
  const transcript = recent
    .map((m) => `${m.role === 'user' ? 'Автор' : 'Лёва'}: ${m.content.slice(0, MAX_MESSAGE_CHARS)}`)
    .join('\n\n');
  const prompt = `${transcript}\n\nОтветь на последнее сообщение автора. Пиши только сам ответ, без подписи «Лёва:».`;
  return { system: parts.join('\n\n'), prompt };
}

/** Validates the chat sent by the browser; returns null if it is not a usable conversation. */
export function parseChat(body: unknown): { messages: ChatMessage[]; path: string } | null {
  if (!body || typeof body !== 'object') return null;
  const { messages, path } = body as { messages?: unknown; path?: unknown };
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const clean: ChatMessage[] = [];
  for (const m of messages) {
    if (!m || typeof m !== 'object') return null;
    const { role, content } = m as { role?: unknown; content?: unknown };
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null;
    const text = content.trim();
    if (text) clean.push({ role, content: text.slice(0, MAX_MESSAGE_CHARS) });
  }
  if (!clean.length || clean[clean.length - 1].role !== 'user') return null;
  return { messages: clean.slice(-MAX_MESSAGES), path: typeof path === 'string' ? path.slice(0, 200) : '/' };
}

/** Which topic or script the page shows, from its path. */
export function pageTarget(path: string): { kind: 'topic' | 'script'; id: number } | null {
  const m = /^\/(topics|scripts)\/(\d+)(?:\/|$)/.exec(path);
  if (!m) return null;
  return { kind: m[1] === 'topics' ? 'topic' : 'script', id: Number(m[2]) };
}

/** The part of an assistant reply that is a script: from the "## ХУК" header on, or null if there is none. */
export function extractScript(reply: string): string | null {
  const m = /^[ \t]*#{2,}\s*ХУК(?=[\s|]|$)/im.exec(reply);
  if (!m) return null;
  const text = reply.slice(m.index).trim();
  return /^[ \t]*#{2,}\s*(СУТЬ|ПАНЧ|ПРИЗЫВ)(?=[\s|]|$)/im.test(text) ? text : null;
}
