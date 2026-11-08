// Vercel Function: emails a visitor's feedback to the owner through Resend.
// The owner's address and the API key live only in Vercel environment variables, never in the page.
// ponytail: no rate limiter; Resend's free plan stops at 100 emails a day. Add one if spam appears.

const kinds = new Set(['idea', 'problem', 'praise', 'other']);
const origins = new Set(['https://kitolune.com']);

function reply(status: number, message: string): Response {
  return Response.json({ message }, { status, headers: { 'cache-control': 'no-store' } });
}

function field(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin');
  if (origin && !origins.has(origin))
    return reply(403, 'Feedback can only be sent from kitolune.com.');
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return reply(400, 'The form could not be read. Try again.');
  }
  // Hidden field that people never see; bots that fill it get a quiet success and no email.
  if (field(body.website, 200)) return reply(200, 'Thanks, your feedback was sent.');

  const message = field(body.message, 4000);
  const email = field(body.email, 200);
  const page = field(body.page, 200);
  const kind = kinds.has(String(body.kind)) ? String(body.kind) : 'other';
  if (message.length < 5) return reply(400, 'Write at least a few words.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return reply(400, 'Check the email address, or leave it empty.');

  const key = process.env.RESEND_API_KEY;
  const to = process.env.FEEDBACK_TO;
  if (!key || !to) return reply(503, 'Feedback is not set up yet. Try again later.');

  const sent = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: process.env.FEEDBACK_FROM ?? 'Kitolune feedback <onboarding@resend.dev>',
      to: [to],
      subject: `Kitolune feedback: ${kind}`,
      text: [
        message,
        '',
        `Type: ${kind}`,
        `Page: ${page.startsWith('/') ? page : 'not given'}`,
        `Reply to: ${email || 'not given'}`,
      ].join('\n'),
      ...(email ? { reply_to: email } : {}),
    }),
  }).catch(() => null);
  if (!sent?.ok) return reply(502, 'Sending failed. Try again in a little while.');
  return reply(200, 'Thanks, your feedback was sent.');
}
