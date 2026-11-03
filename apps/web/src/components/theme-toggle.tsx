'use client';

import { useEffect, useRef, useState } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';
import { useClientReady } from '@kitolune/ui';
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
  const ready = useClientReady();
  const [theme, setTheme] = useState<Preferences['theme']>('system');
  const userSelectedTheme = useRef(false);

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
        if (userSelectedTheme.current) return;
        setTheme(preferences.theme);
        applyTheme(preferences.theme);
      })
      .catch(() => undefined);
  }, []);

  const choose = (next: Preferences['theme']) => {
    userSelectedTheme.current = true;
    setTheme(next);
    applyTheme(next);
    void writePreferences({ version: 1, theme: next }).catch(() => undefined);
  };

  return (
    <>
      <fieldset className="theme-switch" disabled={!ready}>
        <legend className="visually-hidden">Theme</legend>
        {(['system', 'light', 'dark'] as const).map((option) => (
          <label key={option} title={`${option[0]?.toUpperCase()}${option.slice(1)} theme`}>
            <input
              className="visually-hidden"
              type="radio"
              name="theme"
              value={option}
              checked={theme === option}
              onChange={() => choose(option)}
            />
            <span className="visually-hidden">{option}</span>
            {option === 'system' ? (
              <Monitor size={16} aria-hidden="true" />
            ) : option === 'light' ? (
              <Sun size={16} aria-hidden="true" />
            ) : (
              <Moon size={16} aria-hidden="true" />
            )}
          </label>
        ))}
      </fieldset>
      <label className="mobile-theme">
        <span className="visually-hidden">Theme</span>
        <select
          disabled={!ready}
          value={theme}
          onChange={(event) =>
            choose(normalizePreferences({ version: 1, theme: event.target.value }).theme)
          }
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
    </>
  );
}
