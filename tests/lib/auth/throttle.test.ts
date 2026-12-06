import { describe, it, expect } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { GLOBAL_LIMIT, lockedMinutes, PER_IP_LIMIT, recordFailure, recordSuccess, WINDOW_MS } from '@/lib/auth/throttle';

describe('login throttle', () => {
  it('locks one address after too many wrong passwords, for the rest of the window', async () => {
    const db = await createTestDb();
    const t0 = 1_000_000;
    for (let i = 0; i < PER_IP_LIMIT - 1; i++) await recordFailure(db, '1.1.1.1', t0);
    expect(await lockedMinutes(db, '1.1.1.1', t0)).toBe(0);
    await recordFailure(db, '1.1.1.1', t0);
    expect(await lockedMinutes(db, '1.1.1.1', t0)).toBe(15);
    expect(await lockedMinutes(db, '2.2.2.2', t0)).toBe(0);
    expect(await lockedMinutes(db, '1.1.1.1', t0 + WINDOW_MS + 1)).toBe(0);
  });

  it('clears the address on success', async () => {
    const db = await createTestDb();
    for (let i = 0; i < PER_IP_LIMIT; i++) await recordFailure(db, '1.1.1.1', 0);
    await recordSuccess(db, '1.1.1.1');
    expect(await lockedMinutes(db, '1.1.1.1', 0)).toBe(0);
  });

  it('locks everyone when many addresses guess at once', async () => {
    const db = await createTestDb();
    for (let i = 0; i < GLOBAL_LIMIT; i++) await recordFailure(db, `10.0.0.${i}`, 0);
    expect(await lockedMinutes(db, '9.9.9.9', 0)).toBeGreaterThan(0);
  });
});
