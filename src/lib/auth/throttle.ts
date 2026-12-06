import { eq } from 'drizzle-orm';
import type { Db } from '@/db/client';
import { settings } from '@/db/schema';

/** Wrong passwords allowed from one address per window, and from everyone together per window. */
export const PER_IP_LIMIT = 8;
export const GLOBAL_LIMIT = 60;
export const WINDOW_MS = 15 * 60 * 1000;

type Counter = { count: number; since: number };
const PREFIX = 'login_fail:';
const GLOBAL_KEY = `${PREFIX}*`;

function read(value: string | undefined, now: number): Counter {
  try {
    const c = JSON.parse(value ?? '') as Counter;
    if (typeof c.count === 'number' && typeof c.since === 'number' && now - c.since < WINDOW_MS) return c;
  } catch {
    /* missing or broken: start over */
  }
  return { count: 0, since: now };
}

async function get(db: Db, key: string, now: number): Promise<Counter> {
  const [row] = await db.select().from(settings).where(eq(settings.key, key));
  return read(row?.value, now);
}

async function put(db: Db, key: string, c: Counter) {
  const value = JSON.stringify(c);
  await db.insert(settings).values({ key, value }).onConflictDoUpdate({ target: settings.key, set: { value } });
}

/** Minutes until this address may try again, or 0 if it may try now. */
export async function lockedMinutes(db: Db, ip: string, now = Date.now()): Promise<number> {
  const [mine, all] = await Promise.all([get(db, PREFIX + ip, now), get(db, GLOBAL_KEY, now)]);
  const blocked = [mine.count >= PER_IP_LIMIT ? mine : null, all.count >= GLOBAL_LIMIT ? all : null].filter(Boolean) as Counter[];
  if (!blocked.length) return 0;
  const until = Math.max(...blocked.map((c) => c.since + WINDOW_MS));
  return Math.max(1, Math.ceil((until - now) / 60000));
}

export async function recordFailure(db: Db, ip: string, now = Date.now()): Promise<void> {
  for (const key of [PREFIX + ip, GLOBAL_KEY]) {
    const c = await get(db, key, now);
    await put(db, key, { count: c.count + 1, since: c.since });
  }
}

/** A correct password clears this address's counter. */
export async function recordSuccess(db: Db, ip: string): Promise<void> {
  await db.delete(settings).where(eq(settings.key, PREFIX + ip));
}

