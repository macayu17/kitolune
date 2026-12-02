// String tools that need WebCrypto, which is asynchronous. They run in the network-locked string worker.

const encoder = new TextEncoder();

function base32Decode(text: string): Uint8Array {
  const clean = text.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!clean || /[^A-Z2-7]/.test(clean))
    throw new Error('The secret must be Base32: letters A–Z and digits 2–7.');
  const bytes: number[] = [];
  let bits = 0;
  let value = 0;
  for (const char of clean) {
    value = (value << 5) | 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(bytes);
}

async function hmac(hash: string, key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    new Uint8Array(key),
    { name: 'HMAC', hash },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new Uint8Array(data)));
}

/** RFC 6238 time-based one-time password. */
export async function totp(
  secret: Uint8Array,
  unixSeconds: number,
  digits = 6,
  period = 30,
  hash = 'SHA-1',
) {
  const counter = Math.floor(unixSeconds / period);
  const message = new Uint8Array(8);
  new DataView(message.buffer).setBigUint64(0, BigInt(counter));
  const mac = await hmac(hash, secret, message);
  const offset = mac[mac.length - 1]! & 15;
  const code = (new DataView(mac.buffer).getUint32(offset) & 0x7fffffff) % 10 ** digits;
  return String(code).padStart(digits, '0');
}

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export async function signJwt(header: object, payload: object, secret: string): Promise<string> {
  const alg = (header as { alg?: string }).alg ?? 'HS256';
  const hash = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' }[alg];
  if (!hash) throw new Error('Choose HS256, HS384 or HS512.');
  const body = `${base64url(encoder.encode(JSON.stringify(header)))}.${base64url(encoder.encode(JSON.stringify(payload)))}`;
  return `${body}.${base64url(await hmac(hash, encoder.encode(secret), encoder.encode(body)))}`;
}

export const asyncStringTools = new Set(['totp-generator', 'jwt-generator']);

export async function runAsyncStringTool(
  id: string,
  text: string,
  values: Record<string, string>,
): Promise<string> {
  if (id === 'totp-generator') {
    const secret = base32Decode(text);
    const digits = Number(values.digits ?? '6');
    const period = Number(values.period ?? '30');
    if (![6, 7, 8].includes(digits)) throw new Error('Use 6, 7 or 8 digits.');
    if (!(period >= 10 && period <= 300)) throw new Error('Use a period from 10 to 300 seconds.');
    const now = Date.now() / 1000;
    const hash = values.algorithm || 'SHA-1';
    const left = Math.ceil(period - (now % period));
    return [
      `Current code: ${await totp(secret, now, digits, period, hash)}`,
      `Changes in: ${left} seconds`,
      `Next code: ${await totp(secret, now + period, digits, period, hash)}`,
      `Previous code: ${await totp(secret, now - period, digits, period, hash)}`,
    ].join('\n');
  }
  let payload: unknown;
  try {
    payload = JSON.parse(text || '{}');
  } catch (error) {
    throw new Error(`The payload is not valid JSON: ${(error as Error).message}`, { cause: error });
  }
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    throw new Error('The payload must be a JSON object.');
  const secret = values.secret ?? '';
  if (!secret) throw new Error('Enter the signing secret.');
  const claims = { ...(payload as Record<string, unknown>) };
  const now = Math.floor(Date.now() / 1000);
  if (values.issuedAt === 'yes' && claims.iat === undefined) claims.iat = now;
  const hours = Number(values.expiresIn ?? '');
  if (hours > 0 && claims.exp === undefined) claims.exp = now + Math.round(hours * 3600);
  return signJwt({ alg: values.algorithm || 'HS256', typ: 'JWT' }, claims, secret);
}
