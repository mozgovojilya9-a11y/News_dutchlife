import type { Style } from '@/lib/scripts/prompt';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };

export const MAX_MESSAGES = 16;
export const MAX_MESSAGE_CHARS = 4000;

export type AssistantContext = {
  /** What the user has open right now: a topic or a script, already as text. */
  page: string | null;
  /** Fresh topics from the feed, so the assistant can suggest what to film. */
  feed: { id: number; title: string; category: string; score: number }[];
  style: Style;
};

const ROLE = `Ты — Лёва, лев с карандашом, ИИ-помощник русскоязычного юмористического TikTok-канала про мировые новости, мемы и тренды. Ведущие — украинцы, живут в Нидерландах. В новостной серии автор один рассказывает в кадре, разговорно и с шутками, ролики около 60 секунд, в монтаже вставляет мемы и картинки.

Чем ты помогаешь:
- подсказываешь идеи и темы для роликов (в том числе из ленты ниже);
- помогаешь выбрать подачу, хук, панч и призыв к комментариям;
- пишешь и переписываешь сценарии и отдельные куски;
- отвечаешь на вопросы по открытому сценарию.

Как отвечать:
- по-русски, на «ты», коротко и по делу, живым языком; можно с юмором;
- если просят сценарий — пиши блоками ХУК / СУТЬ / ПАНЧ / ПРИЗЫВ с примерными таймингами и пометками монтажа [ВСТАВКА: …] (мем-шаблон по названию, картинка, скрин заголовка);
- если описание ситуации расплывчатое — предложи 2–3 варианта или задай один уточняющий вопрос;
- факты бери только из того, что дал автор, и из контекста ниже. Не выдумывай цифры, имена, цитаты и события. Если факта не знаешь — так и скажи и предложи, что проверить;
- над войной (особенно войной в Украине), терактами, катастрофами и смертями не шутим: такие темы — спокойно и уважительно, без мемов;
- никакой пропаганды ни с какой стороны.`;

/** Builds the system instruction and the prompt (with the conversation so far) for one assistant reply. */
export function buildAssistantPrompt(messages: ChatMessage[], ctx: AssistantContext): { system: string; prompt: string } {
  const parts = [ROLE];
  if (ctx.style.about.trim()) parts.push(`О канале (со слов авторов):\n${ctx.style.about.trim()}`);
  if (ctx.style.examples.trim()) parts.push(`Примеры наших удачных сценариев (повторяй подачу, не содержание):\n${ctx.style.examples.trim()}`);
  if (ctx.feed.length) {
    parts.push(
      `Свежие темы из ленты приложения (оценка «годится для ролика» 0–10):\n${ctx.feed
        .map((t) => `- [${t.category}, ${t.score}/10] ${t.title}`)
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
