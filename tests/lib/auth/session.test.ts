import { describe, it, expect } from 'vitest';
import { signSession, verifySession } from '@/lib/auth/session';

const SECRET = 'test-secret-test-secret-test-secret-123';
const DAY = 24 * 3600 * 1000;

describe('session', () => {
  it('verifies a freshly signed token', async () => {
    const t = await signSession(SECRET);
    expect(await verifySession(t, SECRET)).toBe(true);
  });
  it('rejects a token after 31 days', async () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const t = await signSession(SECRET, now);
    expect(await verifySession(t, SECRET, new Date(now.getTime() + 31 * DAY))).toBe(false);
  });
  it('accepts a token after 29 days', async () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const t = await signSession(SECRET, now);
    expect(await verifySession(t, SECRET, new Date(now.getTime() + 29 * DAY))).toBe(true);
  });
  it('rejects a tampered token', async () => {
    const t = await signSession(SECRET);
    const i = t.length - 5;
    const bad = t.slice(0, i) + (t[i] === 'A' ? 'B' : 'A') + t.slice(i + 1);
    expect(await verifySession(bad, SECRET)).toBe(false);
  });
  it('rejects undefined', async () => {
    expect(await verifySession(undefined, SECRET)).toBe(false);
  });
  it('rejects a token signed with another secret', async () => {
    const t = await signSession('another-secret-another-secret-12345');
    expect(await verifySession(t, SECRET)).toBe(false);
  });
});
