'use client';

import { Button } from '@kitolune/ui';
import { useState } from 'react';

const kinds = [
  ['idea', 'Idea or tool request'],
  ['problem', 'Something is broken'],
  ['praise', 'Something I like'],
  ['other', 'Other'],
] as const;

export function FeedbackForm() {
  const [kind, setKind] = useState<(typeof kinds)[number][0]>('idea');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [note, setNote] = useState('');

  async function send(event: React.FormEvent) {
    event.preventDefault();
    setState('sending');
    setNote('');
    try {
      const response = await fetch('/api/feedback/', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ kind, message, email, website, page: location.pathname }),
      });
      const data = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(data.message ?? 'Sending failed. Try again later.');
      setState('sent');
      setNote(data.message ?? 'Thanks, your feedback was sent.');
      setMessage('');
    } catch (error) {
      setState('error');
      setNote(
        error instanceof TypeError
          ? 'You seem to be offline. Your message is still here, so send it when you reconnect.'
          : error instanceof Error
            ? error.message
            : 'Sending failed. Try again later.',
      );
    }
  }

  return (
    <form className="feedback-form" onSubmit={(event) => void send(event)} noValidate>
      <fieldset className="tool-options">
        <legend>What is it about?</legend>
        {kinds.map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="feedback-kind"
              checked={kind === value}
              onChange={() => setKind(value)}
            />{' '}
            {label}
          </label>
        ))}
      </fieldset>
      <label className="tool-option-field">
        Your feedback
        <textarea
          rows={6}
          maxLength={4000}
          required
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="What happened, or what would you like Kitolune to do?"
        />
      </label>
      <label className="tool-option-field">
        Your email, if you want a reply (optional)
        <input
          type="email"
          maxLength={200}
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label className="feedback-trap" aria-hidden="true">
        Leave this empty
        <input
          tabIndex={-1}
          autoComplete="off"
          value={website}
          onChange={(event) => setWebsite(event.target.value)}
        />
      </label>
      <p className="feedback-note">
        Your message, the page you sent it from and your email, if you add one, go to this site and
        are emailed to the owner through Resend, an email service. Please do not paste private
        document text.
      </p>
      <div className="feedback-actions">
        <Button type="submit" disabled={state === 'sending' || message.trim().length < 5}>
          {state === 'sending' ? 'Sending…' : 'Send feedback'}
        </Button>
        <p role="status" className={state === 'error' ? 'text-danger' : undefined}>
          {note}
        </p>
      </div>
    </form>
  );
}
