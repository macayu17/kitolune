import { describe, expect, it } from 'vitest';
import { runAsyncStringTool, signJwt, totp } from './crypto-string-tools';

describe('crypto string tools', () => {
  it('matches the RFC 6238 test vectors', async () => {
    const sha1 = new TextEncoder().encode('12345678901234567890');
    const sha256 = new TextEncoder().encode('12345678901234567890123456789012');
    expect(await totp(sha1, 59, 8)).toBe('94287082');
    expect(await totp(sha1, 1111111109, 8)).toBe('07081804');
    expect(await totp(sha1, 20000000000, 8)).toBe('65353130');
    expect(await totp(sha256, 59, 8, 30, 'SHA-256')).toBe('46119246');
  });
  it('reads Base32 secrets with spaces and lower case', async () => {
    // GEZDGNBVGY3TQOJQ... is the Base32 form of the RFC secret.
    const out = await runAsyncStringTool(
      'totp-generator',
      'gezd gnbv gy3t qojq gezd gnbv gy3t qojq',
      { digits: '8' },
    );
    expect(out).toMatch(/^Current code: \d{8}\nChanges in: \d+ seconds/);
    await expect(runAsyncStringTool('totp-generator', 'not base32!', {})).rejects.toThrow(/Base32/);
  });
  it('signs HS256 JWTs to match the widely published jwt.io example', async () => {
    // jwt.io's well-known example: secret "your-256-bit-secret".
    expect(
      await signJwt(
        { alg: 'HS256', typ: 'JWT' },
        { sub: '1234567890', name: 'John Doe', iat: 1516239022 },
        'your-256-bit-secret',
      ),
    ).toBe(
      'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
    );
    await expect(runAsyncStringTool('jwt-generator', '[1]', { secret: 'x' })).rejects.toThrow(
      /object/,
    );
    await expect(runAsyncStringTool('jwt-generator', '{}', {})).rejects.toThrow(/secret/);
    const token = await runAsyncStringTool('jwt-generator', '{"sub":"a"}', {
      secret: 's',
      expiresIn: '1',
      issuedAt: 'yes',
    });
    const claims = JSON.parse(atob(token.split('.')[1]!.replace(/-/g, '+').replace(/_/g, '/')));
    expect(claims.exp - claims.iat).toBe(3600);
  });
});
