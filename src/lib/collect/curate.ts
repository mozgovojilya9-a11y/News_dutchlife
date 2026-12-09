import { z } from 'zod';
import type { Category } from './types';
import type { Trend } from './trends';

export type CuratedTopic = {
  itemIds: number[];
  titleRu: string;
  summaryRu: string;
  category: Category;
  score: number;
  scoreReason: string;
  angleRu: string;
  trendRu: string;
  serious: boolean;
};

export const SERIOUS_RULE =
  'serious = true, если тема про войну (особенно войну России против Украины), теракты, катастрофы с жертвами, массовые смерти. Над такими темами не шутят.';

const topicFields = {
  titleRu: { type: 'string', description: 'Заголовок на русском, до 90 символов' },
  summaryRu: { type: 'string', description: '2–3 предложения на русском, только факты из материалов' },
  category: { type: 'string', enum: ['news', 'memes', 'trends'] },
  score: { type: 'integer', minimum: 0, maximum: 10, description: 'Насколько тема годится для смешного короткого ролика' },
  scoreReason: { type: 'string', description: 'Короткая причина оценки на русском' },
  angleRu: {
    type: 'string',
    description:
      'Идея подачи для ролика, 1–2 предложения: в чём шутка или неожиданный угол, с какой фразы начать и какой мем или картинку вставить. Для серьёзной темы — как рассказать спокойно и понятно.',
  },
  trendRu: {
    type: 'string',
    description:
      'К какому текущему тренду, поисковому запросу или громкому обсуждению привязана тема — 2–6 слов на русском. Пустая строка, если ни к какому.',
  },
  serious: { type: 'boolean' },
};

export const TOPIC_SCHEMA = {
  type: 'object',
  properties: topicFields,
  required: Object.keys(topicFields),
};

export const CURATION_SCHEMA = {
  type: 'object',
  properties: {
    topics: {
      type: 'array',
      items: {
        type: 'object',
        properties: { itemIds: { type: 'array', items: { type: 'integer' } }, ...topicFields },
        required: ['itemIds', ...Object.keys(topicFields)],
      },
    },
  },
  required: ['topics'],
};

export const EDITOR_ROLE =
  'Ты редактор русскоязычного юмористического TikTok-канала о мировых новостях, мемах и трендах. Ведущие — украинцы, живут в Нидерландах.';

export const SCORING_RULES = [
  'Оценка score (0–10): насколько из темы выйдет смешной, понятный и вирусный ролик на минуту для русскоязычных зрителей 18–35 лет. Учитывай:',
  '- абсурд и неожиданность («такого не может быть») — главный плюс;',
  '- понятность без контекста: зритель должен понять суть за 5 секунд;',
  '- визуальность: есть фото, видео, скрин или мем, который можно показать;',
  '- узнаваемость: известные люди, бренды, страны, бытовые ситуации, с которыми все сталкивались;',
  '- повод для комментариев: зрители захотят спорить или делиться своим опытом;',
  '- актуальность: тема на волне — её сейчас ищут (есть в списке трендов) или о ней пишут сразу несколько источников (пометка 🔥). Такой ролик попадает в волну и залетает в рекомендации: +1–2 к score, если над темой есть что пошутить.',
  'Шкала: 9–10 — абсурдная и вирусная история, которую хочется переслать другу; 7–8 — хорошая тема с понятной шуткой; 4–6 — можно, но придётся постараться; 0–3 — скучно, сложно или нечего показать.',
  'Скучная политика, сухая экономика, биржа, локальные мелочи, спорт без курьёза, некрологи — низкий score. Не завышай: высокие оценки только для действительно сильных тем.',
  SERIOUS_RULE,
  'Никаких выдуманных фактов: пересказывай только то, что есть в материалах.',
].join('\n');

type CurationItem = { id: number; title: string; excerpt: string; category: Category; buzz?: number; trend?: string | null };

const signals = (i: CurationItem) =>
  [i.buzz ? `🔥 ещё ${i.buzz} ист.` : '', i.trend ? `📈 тренд: ${i.trend}` : ''].filter(Boolean).map((x) => `[${x}] `).join('');

export function buildCurationPrompt(items: CurationItem[], trends: Trend[] = []): { system: string; prompt: string } {
  const system = [
    EDITOR_ROLE,
    'Тебе дают список свежих материалов. Объедини материалы об одном и том же событии в одну тему (itemIds — id всех таких материалов).',
    'Для каждой темы напиши titleRu (до 90 символов, живо, но без кликбейта и без выдумок) и summaryRu (2–3 предложения), выбери category: news — новости, memes — мемы и интернет-культура, trends — тренды и то, что все ищут.',
    'Для каждой темы придумай angleRu — конкретную идею подачи: в чём шутка, с какой фразы начать ролик, какой известный мем-шаблон или картинку вставить. Шутки строй вокруг фактов из материалов, ничего не выдумывай.',
    SCORING_RULES,
    'trendRu: если тема на волне (совпадает с трендом из списка, о ней пишут многие источники или это известный мем/челлендж), коротко и конкретно назови эту волну: что именно ищут или обсуждают («GTA 6 на ПК», «мем I want a burger»). Общий фон вроде «Трамп в новостях» или «кринж в Голливуде» — не волна, тогда пустая строка. Не притягивай за уши.',
    'Тренд сам по себе не делает тему смешной: популярный, но обычный матч, релиз или назначение без курьёза остаётся 4–6. Бонус за волну — только когда есть над чем пошутить.',
    'Отдельный поисковый запрос из Google Trends (одно-два слова) делай темой, только если по нему понятно, что случилось, и есть что показать; иначе пропусти.',
    'Рекламу, мусор и непонятные обрывки можно не включать ни в одну тему.',
  ].join('\n\n');
  const trendList = trends.length
    ? `Сейчас ищут в Google (запрос — примерно поисков):\n${trends
        .slice(0, 25)
        .map((t) => `- ${t.term}${t.traffic ? ` — ${t.traffic >= 1e6 ? `${Math.round(t.traffic / 1e5) / 10}M` : `${Math.round(t.traffic / 1e3)}K`}` : ''}`)
        .join('\n')}\n\n`
    : '';
  const prompt = items
    .map((i) => `[id:${i.id}] (${i.category}) ${signals(i)}${i.title}${i.excerpt ? `\n${i.excerpt.slice(0, 300)}` : ''}`)
    .join('\n\n');
  return { system, prompt: `${trendList}Материалы:\n\n${prompt}` };
}

const topicSchema = z.object({
  itemIds: z.array(z.number().int()),
  titleRu: z.string().trim().min(1),
  summaryRu: z.string().trim().min(1),
  category: z.enum(['news', 'memes', 'trends']),
  score: z.number(),
  scoreReason: z.string().default(''),
  angleRu: z.string().trim().default(''),
  trendRu: z.string().trim().default(''),
  serious: z.boolean().default(false),
});

export const clampScore = (n: number) => Math.max(0, Math.min(10, Math.round(n)));

/** True when the reply has the expected outer shape ({ topics: [...] }), even if some topics are invalid. */
export function isCurationReply(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && Array.isArray((raw as { topics?: unknown }).topics);
}

export function parseCuration(raw: unknown, allowedIds: Set<number>): CuratedTopic[] {
  if (!isCurationReply(raw)) return [];
  const out: CuratedTopic[] = [];
  for (const t of (raw as { topics: unknown[] }).topics) {
    const r = topicSchema.safeParse(t);
    if (!r.success) continue;
    const itemIds = [...new Set(r.data.itemIds.filter((id) => allowedIds.has(id)))];
    if (itemIds.length === 0) continue;
    out.push({ ...r.data, itemIds, score: clampScore(r.data.score) });
  }
  return out;
}
