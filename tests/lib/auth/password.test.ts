import { describe, it, expect } from 'vitest';
import { checkPassword } from '@/lib/auth/password';

describe('checkPassword', () => {
  it('accepts the exact password', () => expect(checkPassword('abc', 'abc')).toBe(true));
  it('rejects a different password', () => expect(checkPassword('abd', 'abc')).toBe(false));
  it('rejects an empty password', () => expect(checkPassword('', 'abc')).toBe(false));
});
