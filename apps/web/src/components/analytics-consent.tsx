'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Button } from '@kitolune/ui';
import {
  isRecordablePage,
  readAnalyticsChoice,
  saveAnalyticsChoice,
  startAnalytics,
} from '@/lib/analytics';

export function AnalyticsConsent() {
  const pathname = usePathname();
  const [asking, setAsking] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!isRecordablePage(pathname)) {
      // A reload is the only way to stop a running recorder before a tool page is used.
      if (started.current) window.location.reload();
      setAsking(false);
      return;
    }
    const choice = readAnalyticsChoice();
    if (choice === 'granted') {
      started.current = true;
      startAnalytics();
    }
    setAsking(choice === null);
  }, [pathname]);

  if (!asking) return null;
  return (
    <section className="analytics-consent" aria-label="Usage recording choice">
      <p>
        May we record how you use this page? Microsoft Clarity would receive your clicks, scrolling
        and this page&apos;s text, and Vercel would receive your visit and how fast the page loaded.
        Neither runs on tool pages or Home, so your files are not included.{' '}
        <a href="/analytics/">About analytics</a>
      </p>
      <div>
        <Button
          variant="quiet"
          onClick={() => {
            saveAnalyticsChoice('denied');
            setAsking(false);
          }}
        >
          No thanks
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            saveAnalyticsChoice('granted');
            started.current = true;
            setAsking(false);
            startAnalytics();
          }}
        >
          Allow
        </Button>
      </div>
    </section>
  );
}
