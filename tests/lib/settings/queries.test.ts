import { describe, it, expect, afterEach } from 'vitest';
import { createTestDb } from '@/db/test-db';
import { getStyle, saveStyle, getProviderName, setProviderName } from '@/lib/settings/queries';

describe('settings', () => {
  const prev = process.env.AI_PROVIDER;
  afterEach(() => { process.env.AI_PROVIDER = prev; });

  it('returns empty style by default', async () => {
    const db = await createTestDb();
    expect(await getStyle(db)).toEqual({ about: '', examples: '' });
  });
  it('keeps the last saved style', async () => {
    const db = await createTestDb();
    await saveStyle(db, { about: 'a', examples: 'b' });
    await saveStyle(db, { about: 'c', examples: 'd' });
    expect(await getStyle(db)).toEqual({ about: 'c', examples: 'd' });
  });
  it('falls back to AI_PROVIDER, then to the saved choice', async () => {
    const db = await createTestDb();
    process.env.AI_PROVIDER = 'groq';
    expect(await getProviderName(db)).toBe('groq');
    await setProviderName(db, 'gemini');
    expect(await getProviderName(db)).toBe('gemini');
  });
  it('defaults to gemini', async () => {
    const db = await createTestDb();
    delete process.env.AI_PROVIDER;
    expect(await getProviderName(db)).toBe('gemini');
  });
});
