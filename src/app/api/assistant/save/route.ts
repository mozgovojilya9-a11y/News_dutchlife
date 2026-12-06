import { getDb } from '@/db/client';
import { saveChatScript } from '@/lib/assistant/save';

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { reply?: unknown; path?: unknown; question?: unknown } | null;
  if (!body || typeof body.reply !== 'string') return Response.json({ ok: false, error: 'Нечего сохранять' }, { status: 400 });
  const result = await saveChatScript(getDb(), {
    reply: body.reply.slice(0, 20_000),
    path: typeof body.path === 'string' ? body.path.slice(0, 200) : '/',
    question: typeof body.question === 'string' ? body.question.slice(0, 500) : '',
  });
  return Response.json(result, { status: result.ok ? 200 : 400 });
}
