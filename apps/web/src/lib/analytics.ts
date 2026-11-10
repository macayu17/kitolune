// Microsoft Clarity records page content, so it may only run where no file or private text can
// appear. Home is excluded: it lists dropped and saved filenames. It is on by default there, with a
// one-time notice and an off switch (owner decision, ADR 2026-11-10).
// Widening this list also needs the matching CSP rules in _headers and vercel.json.
// Vercel Web Analytics and Speed Insights share this choice and these pages. They are same-origin scripts, so the CSP needs no change for them.
const recordablePages = /^\/(about\/|how-it-works\/|changelog\/|guides\/.*)$/;
const consentKey = 'kitolune-analytics-consent';
const noticeKey = 'kitolune-analytics-notice-seen';
const projectId = 'z9swdguhq8';

export type AnalyticsChoice = 'granted' | 'denied';

export function isRecordablePage(pathname: string): boolean {
  return recordablePages.test(pathname);
}

export function readAnalyticsChoice(): AnalyticsChoice | null {
  try {
    const value = localStorage.getItem(consentKey);
    return value === 'granted' || value === 'denied' ? value : null;
  } catch {
    return null;
  }
}

/** On unless this browser turned it off. */
export function analyticsEnabled(): boolean {
  return readAnalyticsChoice() !== 'denied';
}

/** True only the first time; the notice is shown once per browser. */
export function takeAnalyticsNotice(): boolean {
  try {
    if (localStorage.getItem(noticeKey)) return false;
    localStorage.setItem(noticeKey, '1');
  } catch {
    /* Without storage the notice shows on every visit, which is the safer side. */
  }
  return true;
}

export function saveAnalyticsChoice(choice: AnalyticsChoice): void {
  try {
    localStorage.setItem(consentKey, choice);
  } catch {
    /* Without storage the choice lasts for this page only, and Clarity stays off next time. */
  }
  if (choice === 'granted') return;
  for (const name of ['_clck', '_clsk']) {
    document.cookie = `${name}=; Max-Age=0; path=/; domain=.${location.hostname}`;
    document.cookie = `${name}=; Max-Age=0; path=/`;
  }
}

type Clarity = ((...args: unknown[]) => void) & { q?: unknown[] };

function addScript(src: string): void {
  const script = document.createElement('script');
  script.async = true;
  script.src = src;
  document.head.append(script);
}

export function startAnalytics(): void {
  const target = window as unknown as { clarity?: Clarity };
  if (target.clarity) return;
  const clarity: Clarity = (...args) => (clarity.q ??= []).push(args);
  target.clarity = clarity;
  addScript(`https://www.clarity.ms/tag/${projectId}?ref=bwt`);
  // Only people who pressed Allow in the old banner gave consent. Everyone else sends no signal, so
  // Clarity stays cookieless for EEA, UK and Swiss visitors, as its consent mode requires.
  if (readAnalyticsChoice() === 'granted')
    clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  addScript('/_vercel/insights/script.js');
  addScript('/_vercel/speed-insights/script.js');
}
