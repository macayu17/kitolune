import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { hashesMatch, sha256Hex } from './hash';

describe('pack hashes', () => {
  it('matches Node’s SHA-256 and rejects a one-character change', async () => {
    const bytes = new TextEncoder().encode('kitolune');
    const hash = await sha256Hex(bytes);
    const expected = createHash('sha256').update(bytes).digest('hex');
    expect(hash).toBe(expected);
    expect(hashesMatch(hash, hash)).toBe(true);
    expect(hashesMatch(hash, `${hash.slice(0, -1)}0`)).toBe(false);
  });
});
