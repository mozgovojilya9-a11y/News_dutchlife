import type { Category } from '@/db/schema';

export const CATEGORY_LABEL: Record<Category, string> = { news: 'Новости', memes: 'Мемы', trends: 'Тренды' };
export const CATEGORY_EMOJI: Record<Category, string> = { news: '📰', memes: '😂', trends: '📈' };

export function timeAgo(d: Date, now: Date = new Date()): string {
  const s = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (s < 60) return 'только что';
  if (s < 3600) return `${Math.floor(s / 60)} мин назад`;
  if (s < 86400) return `${Math.floor(s / 3600)} ч назад`;
  return `${Math.floor(s / 86400)} д назад`;
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}
