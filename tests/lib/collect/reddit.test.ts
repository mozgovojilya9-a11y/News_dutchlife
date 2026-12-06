import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchReddit } from '@/lib/collect/reddit';

describe('fetchReddit', () => {
  const prev = { id: process.env.REDDIT_CLIENT_ID, secret: process.env.REDDIT_CLIENT_SECRET };
  afterEach(() => {
    process.env.REDDIT_CLIENT_ID = prev.id;
    process.env.REDDIT_CLIENT_SECRET = prev.secret;
  });
  it('skips the source without calling Reddit when no API keys are set', async () => {
    delete process.env.REDDIT_CLIENT_ID;
    delete process.env.REDDIT_CLIENT_SECRET;
    const fetchImpl = vi.fn();
    const items = await fetchReddit(
      { id: 'reddit_memes', name: 'r/memes', category: 'memes', kind: 'reddit', url: 'https://www.reddit.com/r/memes', subreddit: 'memes' },
      fetchImpl as unknown as typeof fetch,
    );
    expect(items).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
