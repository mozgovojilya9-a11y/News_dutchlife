import { describe, it, expect } from 'vitest';
import { normalizeUrl } from '@/lib/collect/url';

describe('normalizeUrl', () => {
  it('strips tracking params, hash and trailing slash, lowercases host', () => {
    expect(normalizeUrl('https://WWW.Example.com/a/?utm_source=x&id=2#top')).toBe('https://www.example.com/a?id=2');
  });
  it('strips fbclid and gclid', () => {
    expect(normalizeUrl('https://a.com/x?fbclid=1&gclid=2')).toBe('https://a.com/x');
  });
  it('keeps root path', () => {
    expect(normalizeUrl('https://a.com/')).toBe('https://a.com/');
  });
});
