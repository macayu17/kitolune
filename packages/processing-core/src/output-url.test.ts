import { describe, expect, it } from 'vitest';
import { createOutputUrl } from './output-url';

describe('createOutputUrl', () => {
  it('creates one URL and revokes it once', () => {
    const created: Blob[] = [];
    const revoked: string[] = [];
    const handle = createOutputUrl(new Blob(['%PDF'], { type: 'application/pdf' }), {
      createObjectURL(blob) {
        created.push(blob);
        return 'blob:kitolune-test';
      },
      revokeObjectURL(url) {
        revoked.push(url);
      },
    });

    expect(handle.url).toBe('blob:kitolune-test');
    expect(created).toHaveLength(1);
    handle.revoke();
    handle.revoke();
    expect(revoked).toEqual(['blob:kitolune-test']);
  });
});
