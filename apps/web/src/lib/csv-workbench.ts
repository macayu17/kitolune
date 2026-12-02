const sample = 'name,region,note\nAda,North,"Follow up, please"\nLin,South,\nLin,South,';

export const csvExamples: Readonly<Record<string, Record<string, string>>> = {
  'csv-analyzer': { text: sample },
  'csv-missing': { text: sample },
  'csv-column-picker': { text: sample, columns: '3, 1' },
  'csv-merge': { text: sample, second: 'name,region,note\nSam,West,Confirmed' },
  'csv-delimiter-converter': { text: sample, from: 'comma', to: 'tab' },
};

export function delimitedOutputMime(delimiter: string | undefined): string {
  if (delimiter === 'comma') return 'text/csv';
  if (delimiter === 'tab') return 'text/tab-separated-values';
  return 'text/plain';
}

export async function readTextInputFile(file: File): Promise<string> {
  if (!file.size) throw new Error('Choose a nonempty text file.');
  if (file.size > 1024 * 1024) throw new Error('Text tools accept files up to 1 MiB.');
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    throw new Error('This file could not be read as UTF-8 text.');
  }
}
