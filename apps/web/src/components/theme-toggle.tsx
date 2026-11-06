'use client';

import { useEffect, useRef, useState } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';
import { useClientReady } from '@kitolune/ui';
import { useSlidingHighlight } from '@/lib/use-sliding-highlight';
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
}

function persistLocalTheme(theme: Preferences['theme']): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* Theme still applies without persistence. */
  }
}

export function ThemeToggle() {
  const ready = useClientReady();
  const [theme, setTheme] = useState<Preferences['theme']>('system');
  const highlight = useSlidingHighlight<HTMLFieldSetElement>(
    'label',
    'label:has(input:checked)',
    theme,
  );
  const userSelectedTheme = useRef(false);
  const transition = useRef<ViewTransition | null>(null);

  useEffect(() => {
    let active = true;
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
    if (saved === 'light' || saved === 'dark' || saved === 'system') applyTheme(stored);
    else
      void readPreferences()
        .then((preferences) => {
          if (!active || userSelectedTheme.current) return;
          setTheme(preferences.theme);
          applyTheme(preferences.theme);
          persistLocalTheme(preferences.theme);
        })
        .catch(() => undefined);
    return () => {
      active = false;
      transition.current?.skipTransition();
    };
  }, []);

  const choose = (next: Preferences['theme'], control: HTMLElement) => {
    userSelectedTheme.current = true;
    persistLocalTheme(next);
    const update = () => {
      setTheme(next);
      applyTheme(next);
    };
    transition.current?.skipTransition();
    if (
      document.startViewTransition &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const bounds = control.getBoundingClientRect();
      const x = bounds.left + bounds.width / 2;
      const y = bounds.top + bounds.height / 2;
      const style = document.documentElement.style;
      style.setProperty('--theme-origin-x', `${x}px`);
      style.setProperty('--theme-origin-y', `${y}px`);
      style.setProperty(
        '--theme-reveal-radius',
        `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))}px`,
      );
      document.documentElement.dataset.themeWave = '';
      const nextTransition = document.startViewTransition(update);
      transition.current = nextTransition;
      void nextTransition.ready.catch(() => undefined);
      void nextTransition.finished
        .catch(() => undefined)
        .finally(() => {
          if (transition.current !== nextTransition) return;
          transition.current = null;
          delete document.documentElement.dataset.themeWave;
        });
    } else update();
    void writePreferences({ version: 1, theme: next }).catch(() => undefined);
  };

  return (
    <>
      <fieldset className="theme-switch" disabled={!ready} {...highlight}>
        <legend className="visually-hidden">Theme</legend>
        <span className="sliding-highlight" aria-hidden="true" />
        {(['system', 'light', 'dark'] as const).map((option) => (
          <label key={option} data-tooltip={`${option[0]?.toUpperCase()}${option.slice(1)} theme`}>
            <input
              className="visually-hidden"
              type="radio"
              name="theme"
              value={option}
              checked={theme === option}
              onChange={(event) =>
                choose(option, event.currentTarget.closest('label') ?? event.currentTarget)
              }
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
            choose(
              normalizePreferences({ version: 1, theme: event.target.value }).theme,
              event.currentTarget,
            )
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
