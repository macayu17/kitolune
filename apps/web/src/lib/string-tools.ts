import { randomInteger, runNumericTool } from './numeric-tools';
import { runBusinessCalculator, amountInWords } from '@kitolune/processing-core';
import { runMathTool } from './math-tools';
import { readJsonTable, runDataTool } from './data-tools';
import { decodeHTML } from 'entities';
import { decodeBase64, encodeBase64 } from './binary-codec';
import { runBatchTwoTool } from './batch-two-tools';
import { runMoreStringTool } from './more-string-tools';

function linesOf(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split('\n');
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function hexBytes(text: string): Uint8Array {
  const clean = text.replace(/\s/g, '');
  if (!/^[0-9a-f]*$/i.test(clean) || clean.length % 2)
    throw new Error('Use complete hexadecimal bytes, such as 48 65 6c 6c 6f.');
  return Uint8Array.from(clean.match(/../g) ?? [], (pair) => Number.parseInt(pair, 16));
}

function utf8(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    throw new Error('These bytes are not valid UTF-8 text.');
  }
}

function inRange(value: string, label: string, min: number, max: number): number {
  const parsed = Number(value);
  if (!value.trim() || !Number.isFinite(parsed) || parsed < min || parsed > max)
    throw new Error(`${label} must be a number from ${min} to ${max}.`);
  return parsed;
}

function hexColor(value: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(value)) throw new Error('Use a 6-digit hex color, such as #7c6aef.');
  return value;
}

// Relative luminance as WCAG 2 defines it, for a #rrggbb color.
function luminance(hex: string): number {
  const weights = [0.2126, 0.7152, 0.0722];
  return [1, 3, 5]
    .map((start) => parseInt(hex.slice(start, start + 2), 16) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * weights[index]!, 0);
}

const minutes = (count: number, perMinute: number) => {
  const seconds = Math.round((count / perMinute) * 60);
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
};

// Every counter shows the same full set, with the one the page is named for first.
export function textStats(text: string, first: string): string {
  const list = words(text);
  const lines = text ? linesOf(text).length : 0;
  const stats: Array<[string, string | number]> = [
    ['Words', list.length],
    ['Characters', text.length],
    ['Characters without spaces', text.replace(/\s/g, '').length],
    ['Sentences', text.split(/[.!?]+/).filter((part) => part.trim()).length],
    ['Paragraphs', text.split(/\n\s*\n/).filter((part) => part.trim()).length],
    ['Lines', lines],
    ['Unique words', new Set(list.map((word) => word.toLowerCase())).size],
    ['Reading time', minutes(list.length, 238)],
    ['Speaking time', minutes(list.length, 150)],
    ['Bytes (UTF-8)', new TextEncoder().encode(text).length],
  ];
  stats.sort(([a], [b]) => Number(b === first) - Number(a === first));
  return stats.map(([label, value]) => `${label}: ${value}`).join('\n');
}

// Trims trailing zeros so generated CSS stays readable: 1.2500 becomes 1.25.
const short = (value: number) => `${Number(value.toFixed(4))}`;

export function runStringTool(
  id: string,
  text: string,
  extra: string,
  second: string,
  values: Record<string, string> = {},
): string {
  if (id === 'utm-builder') {
    const input = values.url?.trim() ?? '';
    if (
      input.length > 8192 ||
      [...input].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127)
    )
      throw new Error(
        'Use a URL of at most 8,192 characters without spaces or control characters.',
      );
    let url: URL;
    try {
      url = new URL(input);
    } catch {
      throw new Error('Enter a complete HTTP or HTTPS website URL.');
    }
    if (
      !/^https?:\/\//i.test(input) ||
      input.includes('\\') ||
      !['http:', 'https:'].includes(url.protocol) ||
      !url.hostname ||
      url.username ||
      url.password
    )
      throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');
    const fields = ['source', 'medium', 'campaign', 'campaignid', 'term', 'content'];
    const entries = fields.map((key, index) => {
      const value = (values[key] ?? '').trim();
      if (
        (index < 3 && !value) ||
        value.length > 500 ||
        [...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
      )
        throw new Error(
          'Source, medium and campaign are required. Each campaign field accepts up to 500 characters without control characters.',
        );
      return [key === 'campaignid' ? 'id' : key, value] as const;
    });
    for (const [key, value] of entries) {
      url.searchParams.delete(`utm_${key}`);
      if (value) url.searchParams.set(`utm_${key}`, value);
    }
    const result = url.href;
    if (result.length > 8192)
      throw new Error('The generated URL exceeds the 8,192-character limit.');
    return result;
  }
  const more = runMoreStringTool(id, text, values);
  if (more !== undefined) return more;
  const batchTwo = runBatchTwoTool(id, text, values);
  if (batchTwo !== undefined) return batchTwo;
  if (id === 'amount-in-words') return amountInWords(values);
  const businessResult = runBusinessCalculator(id, values);
  if (businessResult !== undefined) return businessResult;
  const mathResult = runMathTool(id, values);
  if (mathResult !== undefined) return mathResult;
  const numberResult = runNumericTool(id, text, extra, second, values);
  if (numberResult !== undefined) return numberResult;
  const dataResult = runDataTool(id, text, second, values);
  if (dataResult !== undefined) return dataResult;
  const lines = linesOf(text);
  const counters: Record<string, string> = {
    'word-counter': 'Words',
    'character-counter': 'Characters',
    'line-counter': 'Lines',
    'sentence-counter': 'Sentences',
    'reading-time': 'Reading time',
    'text-analyzer': 'Words',
    'paragraph-counter': 'Paragraphs',
  };
  if (id in counters) return textStats(text, counters[id]!);
  if (id === 'case-converter')
    return extra === 'upper'
      ? text.toUpperCase()
      : extra === 'title'
        ? words(text)
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
            .join(' ')
        : text.toLowerCase();
  if (id === 'sort-lines') return [...lines].sort((a, b) => a.localeCompare(b)).join('\n');
  if (id === 'reverse-lines') return [...lines].reverse().join('\n');
  if (id === 'remove-duplicate-lines') return [...new Set(lines)].join('\n');
  if (id === 'find-replace') return extra ? text.split(extra).join(second) : text;
  if (id === 'text-compare')
    return text === second ? 'The two texts match.' : 'The two texts differ.';
  if (id === 'text-cleaner')
    return lines
      .map((line) => line.trim())
      .filter((line, index, all) => line || all[index - 1])
      .join('\n');
  if (id === 'whitespace-cleaner')
    return lines.map((line) => line.trim().replace(/[ \t]+/g, ' ')).join('\n');
  if (id === 'slug-generator')
    return text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  if (id === 'unicode-converter' || id === 'unicode-inspector')
    return [...text]
      .slice(0, 200)
      .map(
        (char) => `U+${char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, '0')} ${char}`,
      )
      .join('\n');
  if (id === 'extract-emails')
    return text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)?.join('\n') || 'No emails found.';
  if (id === 'extract-urls')
    return text.match(/https?:\/\/[^\s]+/gi)?.join('\n') || 'No URLs found.';
  if (id === 'extract-phone-numbers')
    return text.match(/\+?\d[\d().\-\s]{6,}\d/g)?.join('\n') || 'No phone numbers found.';
  if (id === 'extract-hashtags')
    return text.match(/#[\p{L}\p{N}_]+/gu)?.join('\n') || 'No hashtags found.';
  if (id === 'regex-tester') {
    const found = [...text.matchAll(new RegExp(extra, 'g'))].map((match) => match[0]);
    return found.length ? found.join('\n') : 'No matches.';
  }
  if (id === 'diff-checker') {
    const right = linesOf(second);
    const width = Math.max(lines.length, right.length);
    const changes = [];
    for (let index = 0; index < width; index += 1) {
      if ((lines[index] ?? '') !== (right[index] ?? ''))
        changes.push(`Line ${index + 1}: ${lines[index] ?? ''} → ${right[index] ?? ''}`);
    }
    return changes.length ? changes.join('\n') : 'The lines match.';
  }
  if (id === 'json-formatter' || id === 'json-viewer')
    return JSON.stringify(JSON.parse(text), null, 2);
  if (id === 'json-validator') {
    JSON.parse(text);
    return 'Valid JSON.';
  }
  if (id === 'json-minifier') return JSON.stringify(JSON.parse(text));
  if (id === 'json-diff') {
    let left: unknown;
    let right: unknown;
    try {
      left = JSON.parse(text);
      right = JSON.parse(second);
    } catch {
      throw new Error('Both fields must be JSON.');
    }
    return stableJson(left) === stableJson(right)
      ? 'The JSON values match.'
      : 'The JSON values differ.';
  }
  if (id === 'base64-encode') return encodeBase64(new TextEncoder().encode(text));
  if (id === 'base64-decode') return utf8(decodeBase64(text));
  if (id === 'url-encode') return encodeURIComponent(text);
  if (id === 'url-decode') return decodeURIComponent(text);
  if (id === 'url-parser') {
    const url = new URL(text);
    return [
      `protocol: ${url.protocol}`,
      `host: ${url.host}`,
      `path: ${url.pathname}`,
      `query: ${url.search}`,
      `hash: ${url.hash}`,
    ].join('\n');
  }
  if (id === 'html-encode')
    return text.replace(
      /[&<>"']/g,
      (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
    );
  if (id === 'html-decode') return decodeHTML(text);
  if (id === 'html-minifier' || id === 'css-minifier') return text.replace(/\s+/g, ' ').trim();
  if (id === 'markdown-to-html' || id === 'markdown-preview' || id === 'markdown-editor') {
    const safe = (value: string) =>
      value.replace(
        /[&<>"']/g,
        (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!,
      );
    return lines
      .filter((line) => line.trim())
      .map((line) => {
        const clean = safe(line);
        if (line.startsWith('### ')) return `<h3>${clean.slice(4)}</h3>`;
        if (line.startsWith('## ')) return `<h2>${clean.slice(3)}</h2>`;
        if (line.startsWith('# ')) return `<h1>${clean.slice(2)}</h1>`;
        if (line.startsWith('- ')) return `<li>${clean.slice(2)}</li>`;
        return `<p>${clean.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')}</p>`;
      })
      .join('\n');
  }
  if (id === 'lorem-ipsum')
    return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.';
  if (id === 'password-generator' || id === 'random-string' || id === 'nanoid-generator') {
    const alphabet =
      id === 'password-generator'
        ? 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%'
        : 'abcdefghijklmnopqrstuvwxyz0123456789';
    return Array.from(
      { length: id === 'nanoid-generator' ? 12 : 16 },
      () => alphabet[randomInteger(0, alphabet.length - 1)],
    ).join('');
  }
  if (id === 'uuid-generator') return crypto.randomUUID();
  if (id === 'hash-generator' || id === 'checksum-calculator') return 'Computing SHA-256…';
  if (id === 'timestamp-converter') {
    const input = text.trim();
    const number = Number(input);
    // Numbers are Unix time (seconds below 10^10, else milliseconds); other text is a date string.
    const date = !input
      ? new Date()
      : Number.isFinite(number)
        ? new Date(number < 10_000_000_000 ? number * 1000 : number)
        : new Date(input);
    if (Number.isNaN(date.getTime()))
      throw new Error('Enter Unix seconds, milliseconds, or a date such as 2026-12-02T10:30:00Z.');
    const seconds = Math.round((date.getTime() - Date.now()) / 1000);
    const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
      ['year', 31_536_000],
      ['month', 2_592_000],
      ['day', 86_400],
      ['hour', 3_600],
      ['minute', 60],
      ['second', 1],
    ];
    const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? units.at(-1)!;
    return [
      `ISO 8601 (UTC): ${date.toISOString()}`,
      `Unix seconds: ${Math.floor(date.getTime() / 1000)}`,
      `Unix milliseconds: ${date.getTime()}`,
      `UTC: ${date.toUTCString()}`,
      `Your time zone: ${date.toLocaleString('en-GB', { dateStyle: 'full', timeStyle: 'long' })}`,
      `Relative: ${new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(Math.round(seconds / size), unit)}`,
    ].join('\n');
  }
  if (id === 'binary-to-hex') {
    const clean = text.replace(/\s/g, '');
    if (!/^[01]*$/.test(clean) || clean.length % 8)
      throw new Error('Use complete 8-bit binary bytes, such as 01001000 01101001.');
    return (clean.match(/.{8}/g) ?? [])
      .map((byte) => Number.parseInt(byte, 2).toString(16).padStart(2, '0'))
      .join(' ');
  }
  if (id === 'hex-to-binary')
    return [...hexBytes(text)].map((byte) => byte.toString(2).padStart(8, '0')).join(' ');
  if (id === 'text-to-hex')
    return [...new TextEncoder().encode(text)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(' ');
  if (id === 'hex-to-text') return utf8(hexBytes(text));
  if (id === 'color-converter') {
    let hex = text.trim().replace(/^#/, '');
    if (!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex))
      throw new Error('Use a 3- or 6-digit hex color, such as #fff or #324378.');
    if (hex.length === 3) hex = [...hex].map((digit) => digit.repeat(2)).join('');
    const [red, green, blue] = [0, 2, 4].map((offset) =>
      Number.parseInt(hex.slice(offset, offset + 2), 16),
    );
    return `rgb(${red}, ${green}, ${blue})`;
  }
  if (id === 'query-string-builder')
    return lines
      .filter(Boolean)
      .map((line) => line.split('=').map(encodeURIComponent).join('='))
      .join('&');
  if (id === 'http-status') {
    const codes: Record<string, string> = {
      '200': 'OK',
      '201': 'Created',
      '301': 'Moved Permanently',
      '302': 'Found',
      '400': 'Bad Request',
      '401': 'Unauthorized',
      '403': 'Forbidden',
      '404': 'Not Found',
      '500': 'Internal Server Error',
    };
    return codes[text.trim()] ?? 'That code is not in the short list.';
  }
  if (id === 'mime-lookup') {
    const types: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
      pdf: 'application/pdf',
      txt: 'text/plain',
      json: 'application/json',
      csv: 'text/csv',
      zip: 'application/zip',
    };
    return types[text.trim().replace(/^\./, '').toLowerCase()] ?? 'unknown';
  }
  if (id === 'cron-helper') {
    const [minute, hour, day, month, week] = text.trim().split(/\s+/);
    if (!week) return 'Use five fields: minute hour day month weekday.';
    return `Minute ${minute}, hour ${hour}, day ${day}, month ${month}, weekday ${week}.`;
  }
  if (id === 'ascii-table')
    return Array.from(
      { length: 95 },
      (_, index) => `${index + 32} ${String.fromCharCode(index + 32)}`,
    ).join('\n');
  if (id === 'jwt-decoder') {
    const parts = text.trim().split('.');
    const header = parts[0];
    const payload = parts[1];
    if (parts.length !== 3 || !header || !payload) return 'Paste a JWT with two dots.';
    return `Header\n${readJwtPart(header, 'header')}\n\nPayload\n${readJwtPart(payload, 'payload')}\n\nThe signature is not checked.`;
  }
  if (id === 'json-flatten') {
    const value: unknown = JSON.parse(text);
    if (!value || typeof value !== 'object' || Array.isArray(value))
      throw new Error('Use a JSON object.');
    const entries = Object.entries(value).flatMap(([key, item]) => {
      const children = item && typeof item === 'object' ? Object.entries(item) : [];
      return children.length
        ? children.map(([child, inner]) => [`${key}.${child}`, inner] as const)
        : [[key, item] as const];
    });
    if (new Set(entries.map(([key]) => key)).size !== entries.length)
      throw new Error('Flattening would create duplicate keys. Rename the conflicting keys first.');
    return JSON.stringify(Object.fromEntries(entries), null, 2);
  }
  if (id === 'json-to-table')
    return readJsonTable(text)
      .map((row) =>
        row.map((cell) => (/[|\r\n]/.test(cell) ? JSON.stringify(cell) : cell)).join(' | '),
      )
      .join('\n');
  if (id === 'contrast-checker') {
    const [first, second] = [luminance(hexColor(text)), luminance(hexColor(extra))];
    const exact = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    // WCAG compares the unrounded ratio, so the shown value is cut, never rounded up to a pass.
    const ratio = Math.floor(exact * 100) / 100;
    const pass = (minimum: number) => (exact >= minimum ? 'pass' : 'fail');
    return [
      `Contrast ratio: ${ratio.toFixed(2)}:1`,
      `Normal text: AA ${pass(4.5)}, AAA ${pass(7)}`,
      `Large text: AA ${pass(3)}, AAA ${pass(4.5)}`,
      `Icons and interface parts: ${pass(3)}`,
    ].join('\n');
  }
  if (id === 'gradient-generator')
    return `linear-gradient(90deg, ${hexColor(text || '#324378')}, ${hexColor(extra || '#1f6b4e')})`;
  if (id === 'palette-generator') {
    const base = hexColor(text);
    return [0, 20, 40, 60, 80]
      .map((amount) => {
        const tint = [1, 3, 5]
          .map((start) => parseInt(base.slice(start, start + 2), 16))
          .map((channel) => Math.round(channel + ((255 - channel) * amount) / 100))
          .map((channel) => channel.toString(16).padStart(2, '0'))
          .join('');
        return `#${tint}  ${amount ? `${amount}% lighter` : 'base color'}`;
      })
      .join('\n');
  }
  if (id === 'box-shadow-generator') {
    const x = inRange(values.x ?? '', 'Horizontal offset', -200, 200);
    const y = inRange(values.y ?? '', 'Vertical offset', -200, 200);
    const blur = inRange(values.blur ?? '', 'Blur', 0, 400);
    const spread = inRange(values.spread ?? '', 'Spread', -200, 200);
    const opacity = inRange(values.opacity ?? '', 'Shadow opacity', 0, 100);
    return `box-shadow: ${x}px ${y}px ${blur}px ${spread}px rgb(0 0 0 / ${opacity}%);`;
  }
  if (id === 'border-radius-generator')
    return `border-radius: ${inRange(text, 'Radius', 0, 1000)}px;`;
  if (id === 'type-scale') {
    const base = inRange(text, 'Base size', 1, 200);
    const ratio = inRange(extra, 'Ratio', 1, 3);
    return [0, 1, 2, 3, 4].map((step) => `${(base * ratio ** step).toFixed(1)}px`).join('\n');
  }
  if (id === 'clamp-generator') {
    const small = inRange(text, 'Smallest size', 1, 1000);
    const large = inRange(extra, 'Largest size', 1, 1000);
    const narrow = inRange(second, 'Smallest screen', 1, 10000);
    const wide = inRange(values.wide ?? '', 'Largest screen', 1, 10000);
    if (large <= small) throw new Error('Largest size must be bigger than smallest size.');
    if (wide <= narrow) throw new Error('Largest screen must be wider than smallest screen.');
    const slope = (large - small) / (wide - narrow);
    const rem = (small - slope * narrow) / 16;
    return `clamp(${short(small / 16)}rem, ${short(rem)}rem + ${short(slope * 100)}vw, ${short(large / 16)}rem)`;
  }
  if (id === 'spacing-calculator') {
    const unit = inRange(text, 'Base unit', 1, 100);
    return [1, 2, 3, 4, 6, 8].map((step) => `${short(step * unit)}px`).join('\n');
  }
  if (id === 'color-picker') return hexColor(text || '#324378');
  throw new Error('This tool is not available yet.');
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => stableJson(item)).join(',')}]`;
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableJson(record[key])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

function readJwtPart(part: string, label: string): string {
  try {
    return JSON.stringify(JSON.parse(utf8(decodeBase64(part))), null, 2);
  } catch {
    throw new Error(`The JWT ${label} could not be read.`);
  }
}
