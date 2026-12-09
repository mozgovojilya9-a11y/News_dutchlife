import Link from 'next/link';
import type { Topic } from '@/db/schema';
import { sourceSites } from '@/lib/topics/rank';
import { CATEGORY_EMOJI, CATEGORY_LABEL, hostOf, safeHref, timeAgo } from '@/lib/ui/format';

const sourcesLabel = (n: number) => `${n} ${n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'источника' : 'источников'}`;

function scoreColor(score: number) {
  if (score >= 8) return 'bg-emerald-500/20 text-emerald-300';
  if (score >= 5) return 'bg-amber-500/20 text-amber-300';
  return 'bg-zinc-700/40 text-zinc-300';
}

export function TopicCard({ topic, now }: { topic: Topic; now: Date }) {
  return (
    <article className="card relative flex flex-col gap-2">
      <div className="flex items-center gap-2 text-xs text-zinc-400">
        <span>
          {CATEGORY_EMOJI[topic.category]} {CATEGORY_LABEL[topic.category]}
        </span>
        <span>·</span>
        <span>{timeAgo(topic.createdAt, now)}</span>
        {topic.serious && <span className="rounded-md bg-red-500/20 px-1.5 py-0.5 text-red-300">Серьёзная тема</span>}
        {topic.custom && <span className="rounded-md bg-sky-500/20 px-1.5 py-0.5 text-sky-300">Своя</span>}
        <span className={`ml-auto rounded-md px-2 py-0.5 font-semibold ${scoreColor(topic.score)}`}>{topic.score}/10</span>
      </div>
      <h2 className="text-lg leading-snug font-semibold">
        <Link href={`/topics/${topic.id}`} className="after:absolute after:inset-0">
          {topic.titleRu}
        </Link>
      </h2>
      {(topic.trendRu || sourceSites(topic) >= 3) && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          {topic.trendRu && <span className="rounded-md bg-orange-500/20 px-1.5 py-0.5 text-orange-200">📈 На волне: {topic.trendRu}</span>}
          {sourceSites(topic) >= 3 && <span className="rounded-md bg-zinc-700/50 px-1.5 py-0.5 text-zinc-300">🗞 Пишут {sourcesLabel(sourceSites(topic))}</span>}
        </div>
      )}
      <p className="text-sm text-zinc-300">{topic.summaryRu}</p>
      {topic.angleRu ? (
        <p className="rounded-lg bg-fuchsia-950/40 px-2.5 py-1.5 text-sm text-fuchsia-100/90">
          <span className="mr-1">🎬</span>
          {topic.angleRu}
        </p>
      ) : (
        topic.scoreReason && <p className="text-xs text-zinc-500">💡 {topic.scoreReason}</p>
      )}
      {topic.sourceUrls[0] && (
        <a href={safeHref(topic.sourceUrls[0])} target="_blank" rel="noreferrer" className="relative z-10 self-start text-xs text-fuchsia-400 underline-offset-2 hover:underline">
          {hostOf(topic.sourceUrls[0])}
          {topic.sourceUrls.length > 1 ? ` +${topic.sourceUrls.length - 1}` : ''} ↗
        </a>
      )}
    </article>
  );
}
