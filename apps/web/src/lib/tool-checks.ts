import checks from './tool-checks.json';

// Written from the recorded audit run, not from claims: a tool missing from the file gets no note.
const checkedOn = '8 November 2026';
const method: Record<string, string> = {
  output: 'it ran with a sample input and the downloaded result was opened and confirmed valid',
  page: 'it ran with a sample input and the result shown on the page was confirmed',
  manual: 'it was run by hand with sample files and the result was confirmed',
};

export function toolCheckNote(id: string): string | null {
  const kind = (checks as Record<string, string>)[id];
  return kind && method[kind]
    ? `Last checked ${checkedOn} in desktop Chrome: ${method[kind]}.`
    : null;
}
