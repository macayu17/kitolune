import { describe, expect, it } from 'vitest';
import { normalizePreferences } from './preferences';

describe('preferences', () => {
  it('keeps a valid theme and drops anything else', () => {
    expect(normalizePreferences({ version: 1, theme: 'dark' })).toEqual({
      version: 1,
      theme: 'dark',
    });
    expect(normalizePreferences({ version: 1, theme: 'dark', filename: 'secret.pdf' })).toEqual({
      version: 1,
      theme: 'dark',
    });
    expect(normalizePreferences({ version: 2, theme: 'dark' })).toEqual({
      version: 1,
      theme: 'system',
    });
    expect(normalizePreferences('nope')).toEqual({ version: 1, theme: 'system' });
  });
});
