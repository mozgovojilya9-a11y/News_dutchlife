import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/collect/collect-now', () => ({
  collectNow: vi.fn(async () => ({ fetched: 1, inserted: 1, topicsCreated: 2, rateLimited: false, errors: [] })),
}));

import { POST } from '@/app/api/cron/collect/route';

const req = (auth?: string) => new Request('http://x/api/cron/collect', { method: 'POST', headers: auth ? { Authorization: auth } : {} });

describe('POST /api/cron/collect', () => {
  beforeEach(() => {
    process.env.CRON_SECRET = 'cron-secret';
  });
  it('rejects a request without auth', async () => {
    expect((await POST(req())).status).toBe(401);
  });
  it('rejects a wrong secret', async () => {
    expect((await POST(req('Bearer nope'))).status).toBe(401);
  });
  it('rejects when CRON_SECRET is unset', async () => {
    delete process.env.CRON_SECRET;
    expect((await POST(req('Bearer '))).status).toBe(401);
  });
  it('runs collection with the right secret', async () => {
    const res = await POST(req('Bearer cron-secret'));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ topicsCreated: 2 });
  });
});
