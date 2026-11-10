'use client';

import { Button } from '@kitolune/ui';
import { useEffect, useRef, useState } from 'react';

const kinds = [
  ['problem', 'Report a bug', 'Bug'],
  ['idea', 'Suggest a tool', 'Tool idea'],
  ['other', 'General feedback', 'Other'],
] as const;

export function FeedbackForm({ compact = false }: { compact?: boolean }) {
  const [kind, setKind] = useState<(typeof kinds)[number][0]>('problem');
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [website, setWebsite] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [note, setNote] = useState('');
  const box = useRef<HTMLTextAreaElement>(null);

  // Text typed before the page finished loading is in the box but not yet in state.
  useEffect(() => {
    if (box.current?.value) setMessage(box.current.value);
  }, []);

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
    <form
      className={`feedback-form${compact ? ' feedback-compact' : ''}`}
      onSubmit={(event) => void send(event)}
      noValidate
    >
      <fieldset className="tool-options">
        <legend className={compact ? 'visually-hidden' : undefined}>What is it about?</legend>
        {kinds.map(([value, label, short]) => (
          <label key={value}>
            <input
              type="radio"
              name={compact ? 'feedback-kind-popup' : 'feedback-kind'}
              checked={kind === value}
              onChange={() => setKind(value)}
            />{' '}
            {compact ? short : label}
          </label>
        ))}
      </fieldset>
      <label className="tool-option-field">
        Your feedback
        <textarea
          ref={box}
          rows={compact ? 4 : 6}
          maxLength={4000}
          required
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={
            kind === 'problem'
              ? 'Which tool, what you did, and what went wrong?'
              : kind === 'idea'
                ? 'Which tool would you like, and what should it do?'
                : 'What would you like to tell us?'
          }
        />
      </label>
      <label className="tool-option-field">
        Email for a reply (optional)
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
        Your message, this page&apos;s address and your email, if added, are emailed to the owner
        through Resend. Please do not paste private document text.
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
