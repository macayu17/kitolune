// Microsoft Clarity records page content, so it may only run where no file or private text can
// appear, and only after consent. Home is excluded: it lists dropped and saved filenames.
// Widening this list also needs the matching CSP rules in _headers and vercel.json.
// Vercel Web Analytics and Speed Insights share this consent and these pages, so "off unless you
// allow it" stays true. They are same-origin scripts, so the CSP needs no change for them.
const recordablePages = /^\/(about\/|how-it-works\/|changelog\/|guides\/.*)$/;
const consentKey = 'kitolune-analytics-consent';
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
  clarity('consentv2', { ad_Storage: 'denied', analytics_Storage: 'granted' });
  addScript('/_vercel/insights/script.js');
  addScript('/_vercel/speed-insights/script.js');
}
