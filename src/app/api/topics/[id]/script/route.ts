import type { NextRequest } from 'next/server';
import { getDb } from '@/db/client';
import { getProvider } from '@/lib/ai';
import { generateScriptResponse } from '@/lib/scripts/generate';
import { extractArticle } from '@/lib/topics/extract';

export const maxDuration = 60;

export async function POST(request: NextRequest, ctx: RouteContext<'/api/topics/[id]/script'>) {
  const { id } = await ctx.params;
  const body = (await request.json().catch(() => ({}))) as { length?: string };
  const length = body.length === 'short' || body.length === 'long' ? body.length : 'normal';
  const db = getDb();
  return generateScriptResponse({ db, ai: getProvider(), extract: extractArticle, style: { about: '', examples: '' } }, Number(id), length);
}
