'use client';

import { useEffect, useState } from 'react';
import { Button } from '@kitolune/ui';
import { analyticsEnabled, saveAnalyticsChoice } from '@/lib/analytics';

export function AnalyticsChoiceControl() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => setEnabled(analyticsEnabled()), []);
  if (enabled === null) return null;
  return (
    <p className="mt-3 text-muted">
      {enabled ? 'Analytics are on in this browser.' : 'Analytics are off in this browser.'}{' '}
      <Button
        variant="quiet"
        onClick={() => {
          saveAnalyticsChoice(enabled ? 'denied' : 'granted');
          setEnabled(!enabled);
        }}
      >
        {enabled ? 'Turn off analytics' : 'Turn analytics back on'}
      </Button>
    </p>
  );
}
