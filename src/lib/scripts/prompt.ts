import type { ScriptLength, Topic } from '@/db/schema';
import type { ScriptDoc } from './types';

export const LENGTH_SECONDS = { short: 30, normal: 60, long: 90 } as const;
export const LENGTH_LABEL: Record<ScriptLength, string> = { short: 'Короткий · 30 с', normal: 'Обычный · 60 с', long: 'Длинный · 90 с' };

export type Style = { about: string; examples: string };

/** How a short funny news video works; shared by the script writer and the assistant. */
export const COMEDY_CRAFT = `Как сделать ролик смешным и досматриваемым:
- Хук за 1–3 секунды: неожиданный факт, абсурдный вопрос или «представь, что…». Никаких «Всем привет» и «Сегодня поговорим о…».
- Короткие фразы, как в живой речи. Одна мысль — одна фраза.
- Шутка рождается из контраста: серьёзный тон про абсурд, сравнение с бытовой ситуацией зрителя, неожиданный вывод.
- Правило трёх: два нормальных пункта и третий абсурдный.
- Каждые 5–7 секунд — новый поворот или вставка, чтобы удержать внимание.
- В конце панч, который отсылает к хуку, и простой вопрос зрителям, на который хочется ответить.
- Преувеличения и фантазии — только так, чтобы было очевидно, что это шутка («ощущение, что…», «по-моему, они…», «я уверен, где-то есть…»). Никогда не подавай выдумку как факт: никаких придуманных законов, цифр, событий, товаров и «местных традиций».`;

const SERIOUS = 'Это серьёзная тема. Без шуток, без мемов и без [ВСТАВКА] с мемами, спокойный уважительный тон. Вставки — только фото и скрины по делу.';

function timings(total: number) {
  const hook = 3;
  const cta = Math.round(total * 0.13);
  const punch = Math.round(total * 0.2);
  const bodyEnd = total - cta - punch;
  return { hook: `0–${hook} с`, body: `${hook}–${bodyEnd} с`, punch: `${bodyEnd}–${total - cta} с`, cta: `${total - cta}–${total} с` };
}

function baseSystem(topic: Topic, style: Style): string[] {
  const parts = [
    'Ты сценарист русскоязычного юмористического TikTok-канала. Ведущие — украинцы, живут в Нидерландах. В этой серии роликов автор один рассказывает в кадре мировые новости, мемы и тренды: от первого лица, разговорно, простыми словами, с шутками. Пиши так, как говорят вслух, а не как пишут в газете.',
    COMEDY_CRAFT,
    'По тексту ставь пометки для монтажа в виде [ВСТАВКА: …] — конкретно что показать: известный мем-шаблон по названию, картинку, скрин заголовка или твита.',
    'Факты — только из «Источников» ниже. Ничего не выдумывай: ни цифр, ни имён, ни цитат. Если чего-то нет в источниках — не говори об этом.',
  ];
  if (topic.unverified) parts.push('Часть фактов известна только со слов автора — в тексте помечай такие факты «(со слов автора)».');
  if (topic.serious) parts.push(SERIOUS);
  if (style.about.trim()) parts.push(`О нас:\n${style.about.trim()}`);
  if (style.examples.trim()) parts.push(`Примеры наших сценариев (повторяй подачу, не содержание):\n${style.examples.trim()}`);
  return parts;
}

export function buildScriptPrompt(o: { topic: Topic; context: string; length: ScriptLength; style: Style }): { system: string; prompt: string } {
  const total = LENGTH_SECONDS[o.length];
  const t = timings(total);
  const format = `Выдай сценарий СТРОГО в таком формате, без текста до и после:
## ХУК | ${t.hook}
<цепляющая первая фраза, чтобы зритель не пролистал>
## СУТЬ | ${t.body}
<что произошло, простыми словами, с шутками и [ВСТАВКА: …]>
## ПАНЧ | ${t.punch}
<смешная концовка или вывод>
## ПРИЗЫВ | ${t.cta}
<вопрос к зрителям, чтобы писали в комментариях>
## ПОДПИСЬ
<подпись к видео, 1–2 строки>
## ХЭШТЕГИ
<5–8 хэштегов через пробел>
## ИСТОЧНИКИ
- <название> | <url>`;
  const system = [...baseSystem(o.topic, o.style), format].join('\n\n');
  const prompt = [
    `Длина ролика: примерно ${total} секунд речи (около ${Math.round(total * 2.5)} слов).`,
    `Тема: ${o.topic.titleRu}`,
    `Кратко: ${o.topic.summaryRu}`,
    ...(o.topic.angleRu ? [`Идея подачи от редактора (используй, если она смешная и опирается на факты): ${o.topic.angleRu}`] : []),
    ...(o.topic.trendRu
      ? [`Тема сейчас на волне: ${o.topic.trendRu}. Зацепи это в первые 3 секунды и в хэштегах — зритель должен сразу узнать то, что видит повсюду.`]
      : []),
    `Ссылки на источники:\n${o.topic.sourceUrls.map((u) => `- ${u}`).join('\n') || '- нет'}`,
    `Источники:\n${o.context}`,
  ].join('\n\n');
  return { system, prompt };
}

const KIND_RU = { hook: 'ХУК', body: 'СУТЬ', punch: 'ПАНЧ', cta: 'ПРИЗЫВ' } as const;

export function buildBlockRegenPrompt(o: { doc: ScriptDoc; index: number; topic: Topic; context: string; style: Style }): { system: string; prompt: string } {
  const target = o.doc.blocks[o.index];
  const system = [
    ...baseSystem(o.topic, o.style),
    'Перепиши только один блок сценария. Верни только новый текст этого блока — без заголовка, без пояснений, без кавычек.',
  ].join('\n\n');
  const whole = o.doc.blocks.map((b, i) => `${i === o.index ? '>>> ' : ''}${KIND_RU[b.kind]} (${b.timing}): ${b.text}`).join('\n');
  const prompt = [
    `Тема: ${o.topic.titleRu}`,
    `Весь сценарий (блок для переписывания отмечен >>>):\n${whole}`,
    `Перепиши блок ${KIND_RU[target.kind]} (${target.timing}) по-другому, сохранив длину. Нужен только новый текст этого блока.`,
    `Источники:\n${o.context}`,
  ].join('\n\n');
  return { system, prompt };
}
