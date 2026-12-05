import type { ScriptStatus } from '@/db/schema';

export const STATUS_LABEL: Record<ScriptStatus, string> = { draft: '📝 Черновик', filmed: '🎥 Снято', published: '✅ Опубликовано' };
