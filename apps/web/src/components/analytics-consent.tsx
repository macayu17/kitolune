'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { X } from 'lucide-react';
import { Button } from '@kitolune/ui';
import {
  analyticsEnabled,
  isRecordablePage,
  saveAnalyticsChoice,
  startAnalytics,
  startCounting,
  takeAnalyticsNotice,
} from '@/lib/analytics';

const showFor = 8000;

export function AnalyticsConsent() {
  const pathname = usePathname();
  const [notice, setNotice] = useState<'hidden' | 'shown' | 'fading'>('hidden');
  const [held, setHeld] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    const recordable = isRecordablePage(pathname);
    // A reload is the only way to stop a running recorder before a tool page is used.
    if (!recordable && started.current) {
      window.location.reload();
      return;
    }
    if (!analyticsEnabled()) return;
    startCounting();
    if (recordable) {
      started.current = true;
      startAnalytics();
    }
    if (takeAnalyticsNotice()) setNotice('shown');
  }, [pathname]);

  // Fades on its own, but never while the pointer or keyboard focus is on it.
  useEffect(() => {
    if (notice !== 'shown' || held) return;
    const timer = window.setTimeout(() => setNotice('fading'), showFor);
    return () => window.clearTimeout(timer);
  }, [notice, held]);

  if (notice === 'hidden') return null;
  return (
    <section
      className="analytics-consent"
      data-fading={notice === 'fading' && !held ? '' : undefined}
      aria-label="Analytics notice"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      onTransitionEnd={(event) => {
        if (event.target === event.currentTarget && notice === 'fading' && !held)
          setNotice('hidden');
      }}
    >
      <p>
        We count page visits to improve Kitolune. Your files and what you type into tools are never
        sent. <a href="/analytics/">Details</a>
      </p>
      <div>
        <Button
          variant="quiet"
          onClick={() => {
            saveAnalyticsChoice('denied');
            // Reloading is the only way to stop scripts that already started.
            window.location.reload();
          }}
        >
          Turn off
        </Button>
        <button
          type="button"
          className="analytics-consent-close"
          aria-label="Close"
          onClick={() => setNotice('hidden')}
        >
          <X aria-hidden="true" size={16} />
        </button>
      </div>
    </section>
  );
}
