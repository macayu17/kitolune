'use client';

import { useEffect, useState } from 'react';
import { Button } from '@kitolune/ui';
import { readAnalyticsChoice, saveAnalyticsChoice, type AnalyticsChoice } from '@/lib/analytics';

export function AnalyticsChoiceControl() {
  const [choice, setChoice] = useState<AnalyticsChoice | null>(null);
  useEffect(() => setChoice(readAnalyticsChoice()), []);
  if (choice !== 'granted')
    return <p className="mt-3 text-muted">Usage recording is off in this browser.</p>;
  return (
    <p className="mt-3 text-muted">
      You allowed usage recording.{' '}
      <Button
        variant="quiet"
        onClick={() => {
          saveAnalyticsChoice('denied');
          setChoice('denied');
        }}
      >
        Turn off usage recording
      </Button>
    </p>
  );
}
