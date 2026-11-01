'use client';

import { useEffect, useState } from 'react';
import {
  normalizePreferences,
  readPreferences,
  writePreferences,
  type Preferences,
} from '@kitolune/local-storage';

const STORAGE_KEY = 'kitolune.theme';

function applyTheme(theme: Preferences['theme']): void {
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* Theme still applies without persistence. */
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Preferences['theme']>('system');

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* Use the system preference. */
    }
    const stored = normalizePreferences({
      version: 1,
      theme: saved,
    }).theme;
    setTheme(stored);
    void readPreferences()
      .then((preferences) => {
        setTheme(preferences.theme);
        applyTheme(preferences.theme);
      })
      .catch(() => undefined);
  }, []);

  const choose = (next: Preferences['theme']) => {
    setTheme(next);
    applyTheme(next);
    void writePreferences({ version: 1, theme: next }).catch(() => undefined);
  };

  return (
    <fieldset className="m-0 flex min-h-11 items-center gap-1 border-0 p-0">
      <legend className="visually-hidden">Theme</legend>
      {(['system', 'light', 'dark'] as const).map((option) => (
        <label key={option} className="inline-flex min-h-11 items-center px-1 text-sm">
          <input
            className="mr-1"
            type="radio"
            name="theme"
            value={option}
            checked={theme === option}
            onChange={() => choose(option)}
          />
          {option}
        </label>
      ))}
    </fieldset>
  );
}
