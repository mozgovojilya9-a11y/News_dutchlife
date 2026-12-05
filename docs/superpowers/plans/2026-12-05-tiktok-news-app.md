# TikTok News App: план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Личное PWA для двух авторов, которое собирает мировые новости, мемы и тренды, отбирает и пересказывает их по-русски с помощью бесплатного ИИ, пишет по ним сценарии TikTok-роликов на ~60 секунд и показывает их в режиме суфлёра.

**Architecture:** Next.js 16 (App Router) на Vercel Hobby, Postgres (Neon free) через Drizzle. Сбор тем выполняет эндпоинт `/api/cron/collect`, который каждые 3 часа вызывает GitHub Actions. Бэкенд ИИ (Gemini или Groq) спрятан за интерфейсом `AiProvider`. Сценарий стримится в простом текстовом формате-разметке и после завершения разбирается в структуру `ScriptDoc`.

**Tech Stack:** Next.js 16.5, React, TypeScript, Tailwind 4, drizzle-orm 0.45 + drizzle-kit, @neondatabase/serverless (прод), @electric-sql/pglite (тесты), @google/genai 3.x, groq-sdk 1.x, rss-parser 3.x, @mozilla/readability + linkedom, jose 6, zod 4, vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-05-tiktok-news-app-design.md`

## Global Constraints

- Бюджет $0: только бесплатные тарифы (Vercel Hobby, Neon free, GitHub Actions, Gemini free / Groq free). Никаких платных API, включая платный веб-поиск.
- Весь интерфейс на русском, тёмная тема, mobile-first (ширина от 360px).
- Категории тем строго: `news` («Новости»), `memes` («Мемы»), `trends` («Тренды»).
- Оценка «годится для ролика»: целое 0–10 + короткая причина на русском.
- Темы старше 7 дней не показываются в ленте и не удаляются.
- «Серьёзные темы» (войны, особенно война в Украине; теракты; катастрофы с жертвами; массовые смерти) скрыты по умолчанию, их показывает переключатель «Показать серьёзные». Сценарий по ним пишется без шуток и без мемных вставок.
- Никаких российских государственных и провластных СМИ в источниках.
- Длины сценариев: `short` ≈30 с, `normal` ≈60 с (по умолчанию), `long` ≈90 с.
- Структура сценария: ХУК (0–3 с) → СУТЬ → ПАНЧ → ПРИЗЫВ (вопрос к зрителям). Внизу подпись, 5–8 хэштегов, источники.
- Пометки монтажа строго в виде `[ВСТАВКА: …]` внутри текста блока.
- В кадре один ведущий, автор; сценарий пишется от первого лица.
- Модели запрещено добавлять факты, которых нет в источниках. Факты «со слов автора» помечаются, сценарий получает флаг `unverified`, а в UI показывается «Факты не проверены».
- Вход по общему паролю `APP_PASSWORD`, cookie-сессия на 30 дней.
- Секреты только в env: `DATABASE_URL`, `APP_PASSWORD`, `SESSION_SECRET`, `CRON_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GROQ_API_KEY`, `GROQ_MODEL`, `AI_PROVIDER` (`gemini`|`groq`, по умолчанию `gemini`), `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` (оба необязательны).
- Имена моделей не хардкодятся: берутся из `GEMINI_MODEL` и `GROQ_MODEL`. Актуальные имена проверить в AI Studio и консоли Groq; в `.env.example` указать текущую Flash-модель Gemini.

## Review Focus

1. **ИИ вернул битый JSON, лишние или выдуманные `itemIds`.** Ожидание: невалидные темы отбрасываются, прогон не падает, «обработанными» помечаются только элементы, попавшие в валидные темы. Тест в Task 5.
2. **Лимит ИИ (429) посреди сбора.** Ожидание: прогон останавливается без ошибки, необработанные элементы остаются в очереди до следующего запуска, лента показывает то, что уже есть. Тест в Task 5.
3. **Источник недоступен, отвечает по таймауту или отдаёт мусор вместо XML.** Ожидание: источник пропускается, остальные собираются, в отчёте прогона есть его ошибка. Тест в Task 4.
4. **Модель отошла от разметки сценария** (нет секции, лишний текст до первой секции, оборванный стрим). Ожидание: парсер не падает, текст не теряется, сценарий сохраняется. Тест в Task 9.
5. **Своя тема со ссылкой на TikTok, которая не читается, и пустым описанием.** Ожидание: понятная ошибка «Не получилось прочитать ссылку — опиши, что там происходит». С описанием сценарий создаётся с `unverified = true`. Тест в Task 8.

---

## File Structure

```
src/
  app/
    layout.tsx, globals.css, manifest.ts
    login/page.tsx, login/actions.ts
    page.tsx                          # Лента
    actions.ts                        # refreshFeed server action
    topics/new/page.tsx, topics/new/actions.ts
    topics/[id]/page.tsx              # Тема + генерация сценария
    scripts/page.tsx                  # Архив
    scripts/[id]/page.tsx, scripts/[id]/actions.ts, scripts/[id]/ScriptEditor.tsx
    scripts/[id]/prompter/page.tsx, scripts/[id]/prompter/Prompter.tsx
    settings/page.tsx, settings/actions.ts
    api/cron/collect/route.ts
    api/topics/[id]/script/route.ts   # стрим генерации
  proxy.ts
  db/schema.ts, db/client.ts, db/test-db.ts
  lib/
    auth/session.ts, auth/password.ts
    ai/types.ts, ai/gemini.ts, ai/groq.ts, ai/index.ts
    collect/sources.ts, collect/fetch-feed.ts, collect/reddit.ts, collect/url.ts
    collect/curate.ts, collect/run.ts
    topics/queries.ts, topics/custom.ts, topics/extract.ts
    scripts/types.ts, scripts/markup.ts, scripts/prompt.ts, scripts/context.ts, scripts/queries.ts
    prompter/strip.ts
    settings/queries.ts
tests/ (зеркалит src/lib, плюс tests/fixtures/)
drizzle/ (миграции)
.github/workflows/collect.yml
```

---

### Task 1: Каркас проекта, схема БД, тестовая БД

**Files:**
- Create: `package.json` (через `create-next-app`), `vitest.config.ts`, `.env.example`, `drizzle.config.ts`, `src/db/schema.ts`, `src/db/client.ts`, `src/db/test-db.ts`, `drizzle/*`
- Test: `tests/db/schema.test.ts`

**Interfaces:**
- Produces:
  - `src/db/schema.ts`: enum'ы `category` (`news|memes|trends`), `script_length` (`short|normal|long`), `script_status` (`draft|filmed|published`). Таблицы:
    - `raw_items`: `id serial pk`, `sourceId text`, `category`, `url text unique` (нормализованный), `title text`, `excerpt text`, `publishedAt timestamptz null`, `fetchedAt timestamptz default now`, `topicId int null → topics.id`, `processed bool default false`.
    - `topics`: `id serial pk`, `titleRu text`, `summaryRu text`, `category`, `score int`, `scoreReason text`, `serious bool default false`, `sourceUrls text[]`, `custom bool default false`, `authorNote text null`, `contextText text null`, `unverified bool default false`, `createdAt timestamptz default now`.
    - `scripts`: `id serial pk`, `topicId int → topics.id`, `length script_length`, `doc jsonb` (тип `ScriptDoc`, Task 9), `status script_status default 'draft'`, `createdAt`, `updatedAt`.
    - `settings`: `key text pk`, `value text`.
    - Экспортируемые типы: `Category`, `ScriptLength`, `ScriptStatus` (из enum'ов), `Topic = typeof topics.$inferSelect`, `Script = typeof scripts.$inferSelect`. Остальные задачи импортируют их отсюда.
  - `src/db/client.ts`: `export type Db` (drizzle-инстанс) и `getDb(): Db`, ленивый синглтон на `drizzle-orm/neon-http` с `DATABASE_URL`.
  - `src/db/test-db.ts`: `createTestDb(): Promise<Db>`, PGlite в памяти, к которому применены миграции из `drizzle/` (`drizzle-orm/pglite/migrator`). Все задачи с БД тестируются через него, а код получает `db: Db` параметром.

- [ ] **Step 1:** `npx create-next-app@16 . --ts --tailwind --app --src-dir --eslint --import-alias "@/*" --use-npm` (в непустой папке с `docs/`, если откажет, создать во временной и перенести). Поставить зависимости из Tech Stack. Добавить скрипты `"test": "vitest run"`, `"db:generate": "drizzle-kit generate"`, `"db:migrate": "drizzle-kit migrate"`.
- [ ] **Step 2: Тест** `tests/db/schema.test.ts`:
  - `createTestDb()` → вставка темы и сценария со ссылкой на неё → чтение возвращает `status === 'draft'`, `serious === false`.
  - Повторная вставка `raw_items` с тем же `url` через `onConflictDoNothing()` → в таблице 1 строка.
- [ ] **Step 3:** Запустить `npm test`: FAIL (нет схемы).
- [ ] **Step 4:** Написать схему, `npm run db:generate`, `client.ts`, `test-db.ts`. `.env.example` со всеми переменными из Global Constraints и комментариями на русском.
- [ ] **Step 5:** `npm test`: PASS. `npm run build`: успешно.
- [ ] **Step 6:** Commit `chore: scaffold Next.js app with db schema`.

---

### Task 2: Вход по паролю

**Files:**
- Create: `src/lib/auth/session.ts`, `src/lib/auth/password.ts`, `src/proxy.ts`, `src/app/login/page.tsx`, `src/app/login/actions.ts`
- Test: `tests/lib/auth/session.test.ts`, `tests/lib/auth/password.test.ts`

**Interfaces:**
- Produces:
  - `signSession(secret: string, now?: Date): Promise<string>`: JWT HS256 (jose), `exp` = now + 30 дней.
  - `verifySession(token: string | undefined, secret: string, now?: Date): Promise<boolean>`.
  - `checkPassword(input: string, expected: string): boolean`: сравнение через `timingSafeEqual` по SHA-256 обеих строк.
  - Cookie `session`, httpOnly, secure, sameSite=lax, maxAge 30 дней.
  - `proxy.ts` пропускает без сессии `/login`, `/api/cron/*`, `/manifest.webmanifest`, `/icons/*`, `/_next/*`. Остальное: страницы редиректят на `/login`, `/api/*` отвечают 401.

- [ ] **Step 1: Тесты:** подписанный токен проверяется (`true`); токен, проверенный через 31 день (`now`), даёт `false`; токен с изменённым символом даёт `false`; `undefined` даёт `false`; токен с другим секретом даёт `false`. `checkPassword('abc','abc') === true`, `checkPassword('abd','abc') === false`, `checkPassword('','abc') === false`.
- [ ] **Step 2:** `npm test`: FAIL.
- [ ] **Step 3:** Реализовать session/password, proxy, страницу `/login` (одно поле «Пароль», кнопка «Войти», ошибка «Неверный пароль»). Action ставит cookie и редиректит на `/`.
- [ ] **Step 4:** `npm test`: PASS. `npm run dev`: `/` редиректит на `/login`, верный пароль из `.env.local` пускает внутрь.
- [ ] **Step 5:** Commit `feat: shared password login`.

---

### Task 3: Модуль ИИ (Gemini + Groq)

**Files:**
- Create: `src/lib/ai/types.ts`, `src/lib/ai/gemini.ts`, `src/lib/ai/groq.ts`, `src/lib/ai/index.ts`
- Test: `tests/lib/ai/index.test.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface AiProvider {
    json<T>(o: { system: string; prompt: string; schema: Record<string, unknown> }): Promise<T>;
    stream(o: { system: string; prompt: string }): AsyncIterable<string>;
    text(o: { system: string; prompt: string }): Promise<string>;
  }
  export class RateLimitError extends Error {}
  export function getProvider(name?: 'gemini' | 'groq'): AiProvider;
  export function toAiError(e: unknown): unknown; // 429 / RESOURCE_EXHAUSTED → RateLimitError, иначе исходная ошибка
  ```
  - Gemini: `@google/genai`, `json` через `responseMimeType: 'application/json'` + `responseJsonSchema`, `stream` через `generateContentStream` (`chunk.text`). Модель из `GEMINI_MODEL`.
  - Groq: `groq-sdk` chat completions, `json` через `response_format: { type: 'json_object' }` и описание схемы в system, `stream: true`. Модель из `GROQ_MODEL`.
  - `getProvider()` без аргумента берёт `AI_PROVIDER` (по умолчанию `gemini`). Выбор провайдера в настройках (Task 12) передаётся аргументом.
  - Все ошибки SDK проходят через `toAiError`.

- [ ] **Step 1: Тесты:** `toAiError({ status: 429 })` → `RateLimitError`; `toAiError(new Error('x [429 Too Many Requests]'))` → `RateLimitError`; `toAiError({ status: 'RESOURCE_EXHAUSTED' })` → `RateLimitError`; `toAiError({ status: 500 })` возвращает тот же объект. `getProvider('groq')` и `getProvider('gemini')` возвращают объекты с методами `json/stream/text`; при `AI_PROVIDER=groq` `getProvider()` возвращает groq-реализацию (проверить через экспортированный `providerName` или `instanceof`).
- [ ] **Step 2:** `npm test`: FAIL.
- [ ] **Step 3:** Реализовать. Клиентов создавать лениво внутри методов, чтобы тесты не требовали ключей.
- [ ] **Step 4:** `npm test`: PASS. Ручная проверка с реальным ключом: `npx tsx -e` вызовом `getProvider().text({system:'',prompt:'Скажи привет'})` выводит текст.
- [ ] **Step 5:** Commit `feat: pluggable free AI provider`.

---

### Task 4: Источники и загрузка лент

**Files:**
- Create: `src/lib/collect/sources.ts`, `src/lib/collect/url.ts`, `src/lib/collect/fetch-feed.ts`, `src/lib/collect/reddit.ts`
- Test: `tests/lib/collect/url.test.ts`, `tests/lib/collect/fetch-feed.test.ts`, fixtures `tests/fixtures/feed.xml`, `tests/fixtures/garbage.html`

**Interfaces:**
- Produces:
  ```ts
  type Category = 'news' | 'memes' | 'trends';
  type SourceDef = { id: string; name: string; category: Category; kind: 'rss' | 'reddit'; url: string; subreddit?: string };
  export const SOURCES: SourceDef[];
  type RawItemInput = { sourceId: string; category: Category; url: string; title: string; excerpt: string; publishedAt: Date | null };
  export function normalizeUrl(u: string): string; // lower-case host, без hash, без utm_* / fbclid / gclid, без завершающего '/'
  export function fetchSource(s: SourceDef, fetchImpl?: typeof fetch): Promise<RawItemInput[]>;
  export function fetchAll(sources: SourceDef[], fetchImpl?: typeof fetch): Promise<{ items: RawItemInput[]; errors: { sourceId: string; message: string }[] }>;
  ```
  - Таймаут каждого источника 10 с (`AbortSignal.timeout`). Не больше 25 элементов с источника. `excerpt` очищен от HTML и обрезан до 500 символов. `User-Agent: dutchlife-news/1.0`.
  - `fetchAll` использует `Promise.allSettled`: ошибка одного источника попадает в `errors` и не мешает остальным.
  - Reddit: `kind: 'reddit'`. Если заданы `REDDIT_CLIENT_ID/SECRET`, запрос идёт через OAuth app-only (`https://www.reddit.com/api/v1/access_token`, `grant_type=client_credentials`) на `https://oauth.reddit.com/r/<sub>/hot.json?limit=25`. Иначе используется RSS `https://www.reddit.com/r/<sub>/.rss`.
  - `SOURCES`: Новости: BBC World, The Guardian World, DW на русском, BBC News Русская служба, Meduza, «Настоящее время», AP или Reuters, если у них есть рабочий RSS. Reddit: r/worldnews, r/nottheonion (news); r/memes, r/OutOfTheLoop (memes); r/interestingasfuck (trends). Google Trends: RSS трендовых запросов для `US`, `NL`, `GB` (trends). Know Your Meme, если RSS доступен (memes). Каждый URL проверить вручную (`curl -sI`); нерабочие не включать. Никаких российских государственных и провластных СМИ.

- [ ] **Step 1: Тесты:** `normalizeUrl('https://WWW.Example.com/a/?utm_source=x&id=2#top')` → `'https://www.example.com/a?id=2'`. `fetchSource` с фейковым `fetchImpl`, который отдаёт `feed.xml` (3 элемента): 3 элемента, URL нормализованы, у excerpt нет тегов. `fetchAll` с двумя источниками, где второй отдаёт `garbage.html`, а третий бросает `AbortError`: `items.length === 3`, `errors` содержит 2 записи с правильными `sourceId`.
- [ ] **Step 2:** `npm test`: FAIL.
- [ ] **Step 3:** Реализовать (`rss-parser.parseString` по тексту ответа).
- [ ] **Step 4:** `npm test`: PASS. Скрипт `npx tsx scripts/try-sources.ts` (создать, не коммитить результат) печатает число элементов по каждому реальному источнику; нерабочие удалить из `SOURCES`.
- [ ] **Step 5:** Commit `feat: feed sources and fetching`.

---

### Task 5: Отбор тем ИИ и прогон сбора

**Files:**
- Create: `src/lib/collect/curate.ts`, `src/lib/collect/run.ts`
- Test: `tests/lib/collect/curate.test.ts`, `tests/lib/collect/run.test.ts`

**Interfaces:**
- Consumes: `AiProvider`, `RateLimitError` (Task 3); `fetchAll`, `RawItemInput` (Task 4); `Db`, `createTestDb` (Task 1).
- Produces:
  ```ts
  type CuratedTopic = { itemIds: number[]; titleRu: string; summaryRu: string; category: Category; score: number; scoreReason: string; serious: boolean };
  export function buildCurationPrompt(items: { id: number; title: string; excerpt: string; category: Category }[]): { system: string; prompt: string };
  export const CURATION_SCHEMA: Record<string, unknown>; // { topics: CuratedTopic[] }
  export function parseCuration(raw: unknown, allowedIds: Set<number>): CuratedTopic[]; // zod; отбрасывает невалидные темы и чужие id; score зажимается в 0..10
  export function runCollect(deps: { db: Db; ai: AiProvider; fetchAll: typeof fetchAll; sources: SourceDef[] }): Promise<{ fetched: number; inserted: number; topicsCreated: number; rateLimited: boolean; errors: { sourceId: string; message: string }[] }>;
  ```
  - System-промпт (на русском) задаёт роль: редактор юмористического русскоязычного TikTok-канала о мировых новостях. Модель объединяет элементы об одном событии в одну тему, пишет `titleRu` (≤ 90 символов) и `summaryRu` (2–3 предложения, только факты из элементов) и ставит `score` за юмор, вирусность, понятность и визуальность. `serious = true` для войн (особенно войны в Украине), терактов, катастроф с жертвами и массовых смертей; скучная политика получает низкий score. Мусор и рекламу можно не включать ни в одну тему.
  - `runCollect`: fetchAll → вставка `raw_items` (`onConflictDoNothing` по url) → берёт до 60 необработанных, свежайшие первыми → пачки по 25 → `ai.json` → `parseCuration` → вставка тем (`sourceUrls` из url элементов), у элементов проставляются `topicId` и `processed=true`. Элементы пачки, не вошедшие ни в одну тему, тоже получают `processed=true`, если ответ ИИ был валиден. При `RateLimitError` цикл прерывается, `rateLimited: true`, оставшиеся элементы не трогаются. Другие ошибки пачки логируются, пачка остаётся необработанной, цикл продолжается.

- [ ] **Step 1: Тесты `curate`:**
  - `parseCuration({topics:[{itemIds:[1,99], ...valid, score: 14}]}, new Set([1,2]))` → 1 тема, `itemIds = [1]`, `score = 10`.
  - Тема без `titleRu` или с `category: 'sport'` отбрасывается; `parseCuration('not json', ...)` → `[]`; тема с `itemIds` только из чужих id отбрасывается.
  - `buildCurationPrompt(...)`: `system` содержит «войн» и «Украин»; `prompt` содержит id и заголовки всех элементов.
- [ ] **Step 2: Тесты `run`** (PGlite и фейковые `ai`/`fetchAll`):
  - 3 новых элемента, ИИ возвращает 1 тему с id двух из них → `topicsCreated = 1`, у всех трёх `processed = true`, у двух `topicId` проставлен.
  - Повторный прогон с теми же элементами → `inserted = 0`, ИИ не вызывается.
  - 30 элементов, первая пачка проходит, вторая бросает `RateLimitError` → `rateLimited = true`, 25 обработаны, 5 нет. Следующий прогон с рабочим ИИ обрабатывает эти 5.
  - ИИ возвращает мусор → тем 0, элементы остаются `processed = false`, исключения нет.
- [ ] **Step 3:** `npm test`: FAIL.
- [ ] **Step 4:** Реализовать.
- [ ] **Step 5:** `npm test`: PASS.
- [ ] **Step 6:** Commit `feat: AI topic curation and collect run`.

---

### Task 6: Запуск по расписанию и ручное обновление

**Files:**
- Create: `src/app/api/cron/collect/route.ts`, `src/app/actions.ts` (`refreshFeed`), `.github/workflows/collect.yml`
- Test: `tests/app/cron.test.ts`

**Interfaces:**
- Consumes: `runCollect` (Task 5), `getDb`, `getProvider`, `SOURCES`.
- Produces:
  - `POST /api/cron/collect`: без `Authorization: Bearer ${CRON_SECRET}` отвечает 401, иначе 200 с JSON-отчётом `runCollect`. `export const maxDuration = 60`.
  - `refreshFeed(): Promise<{ topicsCreated: number; rateLimited: boolean }>`: server action, внутри `runCollect`, затем `revalidatePath('/')`.
  - Workflow: `on: schedule: - cron: '0 */3 * * *'` + `workflow_dispatch`; один шаг `curl -fsS -X POST -H "Authorization: Bearer ${{ secrets.CRON_SECRET }}" "${{ secrets.APP_URL }}/api/cron/collect"`.

- [ ] **Step 1: Тест:** вызвать экспортированный `POST` route с `Request` без заголовка → 401; с неверным секретом → 401. (`runCollect` замокать `vi.mock`.) С верным → 200, тело содержит `topicsCreated`.
- [ ] **Step 2:** `npm test`: FAIL. **Step 3:** реализовать. **Step 4:** `npm test`: PASS.
- [ ] **Step 5:** Commit `feat: scheduled and manual feed refresh`.

---

### Task 7: Лента

**Files:**
- Create: `src/lib/topics/queries.ts`, `src/app/page.tsx`, `src/app/layout.tsx` (нижняя навигация: Лента / Архив / Настройки)
- Test: `tests/lib/topics/queries.test.ts`

**Interfaces:**
- Produces:
  - `listFeedTopics(db: Db, o: { category?: Category; showSerious: boolean; now?: Date }): Promise<Topic[]>`: темы не старше 7 дней, `serious=false`, если не `showSerious`. Сортировка: `score desc`, потом `createdAt desc`. Лимит 100.
  - `getTopic(db: Db, id: number): Promise<Topic | null>`.
  - `type Topic = typeof topics.$inferSelect`.
- UI `/`: вкладки «Все / Новости / Мемы / Тренды» (`?cat=`), переключатель «Показать серьёзные» (`?serious=1`), кнопки «Обновить ленту» (`refreshFeed`; если `rateLimited`, показать «Лимит ИИ, часть тем досчитается позже») и «+ Своя тема». Карточка: категория, заголовок, пересказ, бейдж оценки «8/10» с причиной, время («3 ч назад»), ссылка на источник, метка «Серьёзная тема». Тап по карточке ведёт на `/topics/[id]`. Если тем нет: «Тем пока нет — нажми «Обновить ленту»».

- [ ] **Step 1: Тесты (PGlite):** темы со score 3/9/6 → порядок 9,6,3. Тема 8-дневной давности не выдаётся. Серьёзная тема скрыта при `showSerious:false` и есть при `true`. Фильтр `category:'memes'` возвращает только мемы.
- [ ] **Step 2:** FAIL → **Step 3:** реализовать queries и страницу → **Step 4:** `npm test` PASS. В `npm run dev` с засеянными темами лента рендерится на ширине 360px без горизонтального скролла.
- [ ] **Step 5:** Commit `feat: topic feed`.

---

### Task 8: Своя тема

**Files:**
- Create: `src/lib/topics/extract.ts`, `src/lib/topics/custom.ts`, `src/app/topics/new/page.tsx`, `src/app/topics/new/actions.ts`
- Test: `tests/lib/topics/extract.test.ts`, `tests/lib/topics/custom.test.ts`, fixture `tests/fixtures/article.html`, `tests/fixtures/tiktok.html`

**Interfaces:**
- Consumes: `AiProvider`, `Db`.
- Produces:
  - `extractArticle(url: string, fetchImpl?: typeof fetch): Promise<{ title: string; text: string } | null>`: linkedom + Readability. Возвращает `null`, если страница не загрузилась или текст короче 200 символов. Таймаут 10 с, текст обрезан до 12 000 символов.
  - `createCustomTopic(deps: { db: Db; ai: AiProvider; extract: typeof extractArticle }, input: { url?: string; note?: string }): Promise<{ ok: true; topicId: number } | { ok: false; error: string }>`
    - Нет ни url, ни note → ошибка «Вставь ссылку или опиши тему».
    - Url есть, но не прочитан, а note пустой → ошибка ровно «Не получилось прочитать ссылку — опиши, что там происходит».
    - Иначе `contextText` = текст статьи (если есть) + «Со слов автора: …» (если есть note); `unverified = (статьи нет)`; `custom = true`; `authorNote = note`; `sourceUrls = url ? [url] : []`. `titleRu/summaryRu/category/score/scoreReason/serious` получаются одним `ai.json` по тексту (переиспользовать формат `CuratedTopic` без `itemIds`).
- UI: поля «Ссылка» и «Что там происходит (необязательно, но нужно для TikTok)», кнопка «Добавить», при успехе переход на `/topics/[id]`.

- [ ] **Step 1: Тесты:** `extractArticle` на `article.html` → текст содержит ключевую фразу фикстуры. На `tiktok.html` (почти пустой) → `null`. При fetch, который бросает ошибку, → `null`. `createCustomTopic`: 3 ветки ошибок/успеха выше; при note без статьи → `unverified === true`, `contextText` содержит «Со слов автора»; при статье → `unverified === false`.
- [ ] **Step 2:** FAIL → **Step 3:** реализовать → **Step 4:** PASS.
- [ ] **Step 5:** Commit `feat: add custom topic by link or note`.

---

### Task 9: Генерация сценария

**Files:**
- Create: `src/lib/scripts/types.ts`, `src/lib/scripts/markup.ts`, `src/lib/scripts/prompt.ts`, `src/lib/scripts/context.ts`, `src/lib/scripts/queries.ts`, `src/app/api/topics/[id]/script/route.ts`, `src/app/topics/[id]/page.tsx`
- Test: `tests/lib/scripts/markup.test.ts`, `tests/lib/scripts/prompt.test.ts`, `tests/lib/scripts/queries.test.ts`

**Interfaces:**
- Consumes: `getTopic`, `extractArticle`, `AiProvider`, `getStyle` (Task 12; до Task 12 подставлять пустой стиль `{ about: '', examples: '' }` через параметр).
- Produces:
  ```ts
  type BlockKind = 'hook' | 'body' | 'punch' | 'cta';
  type ScriptBlock = { kind: BlockKind; timing: string; text: string };
  type ScriptDoc = { blocks: ScriptBlock[]; caption: string; hashtags: string[]; sources: { title: string; url: string }[]; unverified: boolean };
  export const LENGTH_SECONDS = { short: 30, normal: 60, long: 90 } as const;
  export function parseScriptMarkup(text: string, unverified: boolean): ScriptDoc;
  export function buildScriptPrompt(o: { topic: Topic; context: string; length: ScriptLength; style: { about: string; examples: string } }): { system: string; prompt: string };
  export function buildTopicContext(topic: Topic, rawExcerpts: string[], extract: typeof extractArticle): Promise<string>; // custom → contextText; иначе статьи по sourceUrls (до 3), а если не прочитались — excerpts
  export function createScript(db: Db, topicId: number, length: ScriptLength, doc: ScriptDoc): Promise<number>;
  export function getScript(db: Db, id: number): Promise<(Script & { topic: Topic }) | null>;
  export function updateScript(db: Db, id: number, patch: { doc?: ScriptDoc; status?: ScriptStatus }): Promise<void>; // обновляет updatedAt
  export function listScripts(db: Db): Promise<(Script & { topicTitle: string })[]>; // updatedAt desc
  ```
  - **Разметка**, которую модель обязана выдать (точный формат в system-промпте):
    ```
    ## ХУК | 0–3 с
    <текст>
    ## СУТЬ | 3–40 с
    <текст>
    ## ПАНЧ | 40–52 с
    <текст>
    ## ПРИЗЫВ | 52–60 с
    <текст>
    ## ПОДПИСЬ
    <текст>
    ## ХЭШТЕГИ
    #a #b ...
    ## ИСТОЧНИКИ
    - <название> | <url>
    ```
    Секция СУТЬ может повторяться. Тайминги масштабируются под `LENGTH_SECONDS[length]`.
  - **Парсер** терпим к ошибкам: регистр и пробелы в заголовках не важны; текст до первого заголовка добавляется в начало первого `body`; неизвестный заголовок считается `body`; нет секции → блока нет (пустые блоки не создаются); хэштеги без `#` дополняются `#`; строка источника без `|` → `{title: line, url: ''}`. Пустая строка → `blocks: []`, без исключения.
  - **Промпт** (system на русском): автор ведёт русскоязычный юмористический TikTok и в этой серии рассказывает новости один, от первого лица, разговорно и простыми словами. Хук цепляет за 3 с. По тексту стоят `[ВСТАВКА: …]` с конкретными мемами, картинками или скринами. Длина ≈ N секунд речи (~2,5 слова в секунду). Факты только из «Источников» ниже. Если `topic.unverified`, факты из описания автора помечаются «(со слов автора)». В конце 5–8 хэштегов. Если `topic.serious`: «Это серьёзная тема. Без шуток, без мемов и без [ВСТАВКА] с мемами, спокойный уважительный тон». Если в стиле есть `about`/`examples`, они вставляются блоками «О нас» и «Примеры наших сценариев».
  - **Route** `POST /api/topics/[id]/script` с телом `{ length }`: строит контекст и промпт, стримит `ai.stream` как `text/plain; charset=utf-8`; по завершении `parseScriptMarkup` → `createScript`, а в конец стрима добавляется служебная строка `\n<<<SCRIPT_ID:123>>>`. При `RateLimitError` до начала стрима отвечает 429 с текстом «Лимит бесплатного ИИ исчерпан, попробуй через минуту»; при обрыве в процессе сохраняется то, что успело прийти.
  - **Страница `/topics/[id]`**: тема, источники, метка «Факты не проверены», если `unverified`. Выбор длины (Короткий 30 с / Обычный 60 с / Длинный 90 с, по умолчанию обычный), кнопка «Написать сценарий». Текст появляется по мере стрима, по `SCRIPT_ID` идёт переход на `/scripts/[id]`. Ниже список уже написанных сценариев по этой теме.

- [ ] **Step 1: Тесты markup:** полный пример → 4 блока с kind `hook/body/punch/cta`, timing `'0–3 с'`, `hashtags.length` совпадает, `sources[0].url` верный. Две СУТИ → два `body`. Текст до первого заголовка попадает в первый body. `'## хук|0-3 с'` распознаётся. Без ИСТОЧНИКОВ → `sources: []`. Оборванный посреди СУТИ → hook + body с частичным текстом. `parseScriptMarkup('', false).blocks` → `[]`. Хэштег `мемы` → `#мемы`.
- [ ] **Step 2: Тесты prompt:** `length:'long'` → prompt содержит «90»; `serious:true` → system содержит «Без шуток»; `serious:false` → не содержит; style.about → содержит «О нас» и текст; `unverified` → «со слов автора»; context попадает в prompt.
- [ ] **Step 3: Тесты queries (PGlite):** create → get возвращает doc и topic; update status → `filmed`, `updatedAt` вырос; `listScripts` упорядочен.
- [ ] **Step 4:** FAIL → **Step 5:** реализовать → **Step 6:** PASS. Вручную с реальным ключом: сценарий по теме стримится и открывается.
- [ ] **Step 7:** Commit `feat: streaming script generation`.

---

### Task 10: Редактор сценария и архив

**Files:**
- Create: `src/app/scripts/[id]/page.tsx`, `src/app/scripts/[id]/ScriptEditor.tsx`, `src/app/scripts/[id]/actions.ts`, `src/app/scripts/page.tsx`; Modify: `src/lib/scripts/prompt.ts`
- Test: `tests/lib/scripts/format.test.ts`, дополнение `tests/lib/scripts/prompt.test.ts`

**Interfaces:**
- Consumes: Task 9 (`getScript`, `updateScript`, `listScripts`, `buildScriptPrompt`, `buildTopicContext`).
- Produces:
  - `formatScriptForCopy(doc: ScriptDoc): string` в `src/lib/scripts/markup.ts`: собирает ту же разметку, что понимает парсер (round-trip: `parseScriptMarkup(formatScriptForCopy(d), d.unverified)` даёт эквивалентный `d`).
  - `buildBlockRegenPrompt(o: { doc: ScriptDoc; index: number; topic: Topic; context: string; style }): { system; prompt }`: просит переписать только блок `index`, вернуть только его текст.
  - Actions: `saveScript(id, doc)`, `setStatus(id, status)`, `regenerateBlock(id, index): Promise<{ text: string } | { error: string }>` (через `ai.text`; при `RateLimitError` возвращает `{error:'Лимит бесплатного ИИ исчерпан, попробуй через минуту'}`). «Перегенерировать всё» делается повторным `POST /api/topics/[topicId]/script` с той же длиной: создаётся новая версия, старая остаётся в архиве.
- UI `/scripts/[id]`: блоки с заголовком и таймингом, textarea с авто-высотой, у каждого кнопка «↻». `[ВСТАВКА: …]` подсвечены в превью над textarea. Поля подписи и хэштегов, список источников, бейдж «Факты не проверены». Кнопки «Сохранить», «Скопировать» (clipboard, `formatScriptForCopy`), «Перегенерировать всё», «Суфлёр» (→ `/scripts/[id]/prompter`), селектор статуса Черновик / Снято / Опубликовано.
- UI `/scripts`: список с заголовком темы, датой, длиной и статусом, фильтр по статусу.

- [ ] **Step 1: Тесты:** round-trip `formatScriptForCopy` → `parseScriptMarkup` на документе из 4 блоков, 6 хэштегов и 2 источников. `buildBlockRegenPrompt` с `index:0` содержит текст остальных блоков как контекст и требование «только новый текст этого блока»; для серьёзной темы правило «Без шуток» на месте.
- [ ] **Step 2:** FAIL → **Step 3:** реализовать → **Step 4:** PASS. Вручную: правка, сохранение, перезагрузка — правки на месте; «↻» меняет только один блок.
- [ ] **Step 5:** Commit `feat: script editor and archive`.

---

### Task 11: Режим суфлёра

**Files:**
- Create: `src/lib/prompter/strip.ts`, `src/app/scripts/[id]/prompter/page.tsx`, `src/app/scripts/[id]/prompter/Prompter.tsx`
- Test: `tests/lib/prompter/strip.test.ts`

**Interfaces:**
- Consumes: `getScript`, `ScriptDoc`.
- Produces:
  - `toPrompterText(doc: ScriptDoc): string[]`: абзацы речи в порядке блоков. Все `[ВСТАВКА: …]` удалены (включая многословные и несколько в строке), двойные пробелы схлопнуты, пустые абзацы выброшены. Подпись, хэштеги, источники и тайминги не входят.
- UI: полноэкранный чёрный фон, белый текст по центру, автопрокрутка через `requestAnimationFrame`. Тап по тексту ставит на паузу и снимает с неё. Панель (скрывается через 3 с бездействия): скорость (слайдер 1–10), размер шрифта (24–72px), «Зеркально» (`transform: scaleX(-1)`), «С начала», «Выход». Настройки сохраняются в `localStorage` (`prompter:speed`, `prompter:font`, `prompter:mirror`). Wake Lock: `navigator.wakeLock.request('screen')` при открытии и повторно на `visibilitychange`; если API нет, ничего не ломается.

- [ ] **Step 1: Тесты:** `'Привет [ВСТАВКА: мем «this is fine»] друзья'` → `'Привет друзья'`; две вставки в строке удаляются; блок, состоящий только из вставки, выпадает; порядок hook → body → punch → cta сохраняется.
- [ ] **Step 2:** FAIL → **Step 3:** реализовать → **Step 4:** PASS. Вручную на телефоне (или в DevTools mobile): прокрутка плавная, пауза по тапу, зеркало работает.
- [ ] **Step 5:** Commit `feat: teleprompter mode`.

---

### Task 12: Настройки, PWA, README

**Files:**
- Create: `src/lib/settings/queries.ts`, `src/app/settings/page.tsx`, `src/app/settings/actions.ts`, `src/app/manifest.ts`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/maskable-512.png`, `README.md`; Modify: места вызова `getProvider()` и пустого стиля в Tasks 6, 8, 9, 10
- Test: `tests/lib/settings/queries.test.ts`

**Interfaces:**
- Produces:
  - `getStyle(db: Db): Promise<{ about: string; examples: string }>` (ключи `style_about`, `style_examples`; по умолчанию пустые строки).
  - `saveStyle(db: Db, s: { about: string; examples: string }): Promise<void>` (upsert).
  - `getProviderName(db: Db): Promise<'gemini' | 'groq'>` (ключ `ai_provider`, иначе env `AI_PROVIDER`, иначе `gemini`); `setProviderName(db, name)`.
  - Все места, где создаётся провайдер, получают его через `getProvider(await getProviderName(db))`, а сценарии получают `await getStyle(db)`.
  - Manifest: `name: 'Новостная кухня'`, `short_name: 'Новости'`, `display: 'standalone'`, `background_color` и `theme_color` под тёмную тему, `start_url: '/'`, `lang: 'ru'`, иконки 192/512 + maskable.
- UI `/settings`: textarea «О нас и нашей подаче», textarea «Примеры удачных сценариев (1–3)», радио «ИИ: Gemini / Groq», кнопки «Сохранить» и «Выйти» (удаляет cookie).
- README (на русском): что нужно завести (Neon, ключ Gemini в AI Studio, по желанию ключ Groq и приложение Reddit), все env-переменные, деплой на Vercel, секреты GitHub `APP_URL` и `CRON_SECRET` для workflow, установка PWA на Android (Chrome → «Добавить на главный экран»), Mac и Windows (Chrome/Edge → «Установить приложение»), создание Reddit-приложения типа «script».

- [ ] **Step 1: Тесты (PGlite):** `getStyle` на пустой БД → пустые строки; `saveStyle` дважды → `getStyle` возвращает последнее; `getProviderName` без настройки и с `AI_PROVIDER=groq` → `groq`, после `setProviderName(db,'gemini')` → `gemini`.
- [ ] **Step 2:** FAIL → **Step 3:** реализовать и протянуть по местам вызова → **Step 4:** PASS. `npm run build` успешен. В Chrome DevTools → Application → Manifest нет ошибок, приложение предлагается к установке.
- [ ] **Step 5:** Commit `feat: settings, PWA manifest, setup README`.

---

### Task 13: Деплой (вместе с пользователем)

Нужны аккаунты пользователя, поэтому задача выполняется в диалоге: каждый шаг, где нужен логин или ключ, пользователь делает сам по подсказке.

- [ ] **Step 1:** Пользователь создаёт приватный GitHub-репозиторий; push `main`.
- [ ] **Step 2:** Пользователь создаёт бесплатную БД Neon и получает ключ Gemini в AI Studio. Локально: `.env.local` → `npm run db:migrate`.
- [ ] **Step 3:** Проект Vercel из репозитория (через Vercel MCP или дашборд), заданы все env из Global Constraints, деплой.
- [ ] **Step 4:** В GitHub заданы секреты `APP_URL` и `CRON_SECRET`; workflow запущен вручную через `workflow_dispatch`, ответ 200, в ленте появились темы.
- [ ] **Step 5:** Проверка на проде: вход, лента, своя тема, сценарий, суфлёр на телефоне, установка PWA на Android и на компьютер.
