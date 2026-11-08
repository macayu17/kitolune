import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../api/feedback';

const send = (body: unknown, origin = 'https://kitolune.com') =>
  POST(
    new Request('https://kitolune.com/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin },
      body: JSON.stringify(body),
    }),
  );

describe('feedback function', () => {
  const resend = vi.fn();
  beforeEach(() => {
    vi.stubEnv('RESEND_API_KEY', 're_test');
    vi.stubEnv('FEEDBACK_TO', 'owner@example.com');
    resend.mockReset().mockResolvedValue(new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', resend);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('emails the message to the owner with the visitor as reply-to', async () => {
    const response = await send({
      kind: 'problem',
      message: 'Merge stops at file three.',
      email: 'visitor@example.com',
      page: '/pdf/merge/',
    });
    expect(response.status).toBe(200);
    const [url, init] = resend.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    const email = JSON.parse(init.body);
    expect(email.to).toEqual(['owner@example.com']);
    expect(email.reply_to).toBe('visitor@example.com');
    expect(email.subject).toBe('Kitolune feedback: problem');
    expect(email.text).toContain('Merge stops at file three.');
    expect(email.text).toContain('Page: /pdf/merge/');
    expect(init.headers.authorization).toBe('Bearer re_test');
  });

  it('refuses short messages, bad emails and other sites without sending', async () => {
    expect((await send({ message: 'hi' })).status).toBe(400);
    expect((await send({ message: 'A real message', email: 'not-an-email' })).status).toBe(400);
    expect((await send({ message: 'A real message' }, 'https://evil.example')).status).toBe(403);
    expect(resend).not.toHaveBeenCalled();
  });

  it('quietly drops bot submissions that fill the hidden field', async () => {
    const response = await send({ message: 'Buy things now', website: 'spam.example' });
    expect(response.status).toBe(200);
    expect(resend).not.toHaveBeenCalled();
  });

  it('says so when it is not configured or Resend fails', async () => {
    vi.stubEnv('FEEDBACK_TO', '');
    expect((await send({ message: 'A real message' })).status).toBe(503);
    vi.stubEnv('FEEDBACK_TO', 'owner@example.com');
    resend.mockResolvedValue(new Response('{}', { status: 500 }));
    expect((await send({ message: 'A real message' })).status).toBe(502);
  });
});
