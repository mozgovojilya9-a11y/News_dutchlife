import { checkPassword } from '@/lib/auth/password';
import { collectNow } from '@/lib/collect/collect-now';

export const maxDuration = 300;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET ?? '';
  const auth = request.headers.get('authorization') ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!secret || !checkPassword(token, secret)) return new Response('Unauthorized', { status: 401 });
  const report = await collectNow();
  return Response.json(report);
}
