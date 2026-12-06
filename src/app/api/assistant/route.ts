import { getDb } from '@/db/client';
import { getProvider } from '@/lib/ai';
import { parseChat } from '@/lib/assistant/prompt';
import { assistantResponse, loadAssistantContext } from '@/lib/assistant/reply';
import { getProviderName, getStyle } from '@/lib/settings/queries';

export const maxDuration = 120;

export async function POST(request: Request) {
  const t0 = Date.now();
  const chat = parseChat(await request.json().catch(() => null));
  if (!chat) return new Response('Пустой вопрос', { status: 400 });
  const db = getDb();
  const ctx = await loadAssistantContext(db, chat.path, await getStyle(db));
  const ai = getProvider(await getProviderName(db));
  const tDb = Date.now();
  const res = await assistantResponse(ai, chat.messages, ctx);
  console.log(`[assistant] db ${tDb - t0}ms, ai first chunk ${Date.now() - tDb}ms, provider=${ai.name}, status=${res.status}`);
  return res;
}
