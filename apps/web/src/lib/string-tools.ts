import { runNumericTool } from './numeric-tools';
import { runMathTool } from './math-tools';
import { runDataTool } from './data-tools';
import { decodeHTML } from 'entities';
import { decodeBase64, encodeBase64 } from './binary-codec';

function linesOf(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split('\n');
}

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

export function runStringTool(
  id: string,
  text: string,
  extra: string,
  second: string,
  values: Record<string, string> = {},
): string {
  const mathResult = runMathTool(id, values);
  if (mathResult !== undefined) return mathResult;
  const numberResult = runNumericTool(id, text, extra, second);
  if (numberResult !== undefined) return numberResult;
  const dataResult = runDataTool(id, text);
  if (dataResult !== undefined) return dataResult;
  const lines = linesOf(text);
  if (id === 'word-counter') return `${words(text).length} words`;
  if (id === 'character-counter')
    return `${text.length} characters\n${text.replace(/\s/g, '').length} without spaces`;
  if (id === 'line-counter') return `${text.length ? lines.length : 0} lines`;
  if (id === 'sentence-counter')
    return `${text.split(/[.!?]+/).filter((part) => part.trim()).length} sentences`;
  if (id === 'reading-time')
    return `${Math.max(1, Math.ceil(words(text).length / 220))} minute read`;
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
  if (id === 'base64-decode') return new TextDecoder().decode(decodeBase64(text));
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
    const bytes = new Uint8Array(id === 'nanoid-generator' ? 12 : 16);
    crypto.getRandomValues(bytes);
    return [...bytes].map((byte) => alphabet[byte % alphabet.length]).join('');
  }
  if (id === 'uuid-generator') return crypto.randomUUID();
  if (id === 'ulid-generator')
    return `${Date.now().toString(36)}${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`.toUpperCase();
  if (id === 'hash-generator' || id === 'checksum-calculator') return 'Computing SHA-256…';
  if (id === 'timestamp-converter') {
    const number = Number(text);
    if (Number.isFinite(number) && text.trim())
      return new Date(number < 10_000_000_000 ? number * 1000 : number).toISOString();
    return `${Math.floor(Date.now() / 1000)}`;
  }
  if (id === 'binary-to-hex')
    return (
      text
        .replace(/\s/g, '')
        .match(/.{1,8}/g)
        ?.map((chunk) => Number.parseInt(chunk, 2).toString(16))
        .join(' ') || ''
    );
  if (id === 'hex-to-binary')
    return (
      text
        .replace(/[^0-9a-f]/gi, '')
        .match(/../g)
        ?.map((pair) => Number.parseInt(pair, 16).toString(2).padStart(8, '0'))
        .join(' ') || ''
    );
  if (id === 'text-to-hex')
    return [...new TextEncoder().encode(text)]
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(' ');
  if (id === 'hex-to-text')
    return new TextDecoder().decode(
      new Uint8Array((text.match(/[0-9a-f]{2}/gi) ?? []).map((pair) => Number.parseInt(pair, 16))),
    );
  if (id === 'color-converter') {
    const [red, green, blue] = [0, 2, 4].map((offset) =>
      Number.parseInt(text.replace('#', '').slice(offset, offset + 2), 16),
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
  if (id === 'json-flatten')
    return JSON.stringify(
      Object.entries(JSON.parse(text) as Record<string, unknown>).flatMap(([key, value]) =>
        typeof value === 'object' && value
          ? Object.entries(value).map(([child, inner]) => [`${key}.${child}`, inner])
          : [[key, value]],
      ),
    );
  if (id === 'json-to-table') {
    const rows = JSON.parse(text) as Record<string, unknown>[];
    const keys = Object.keys(rows[0] ?? {});
    return [
      keys.join(' | '),
      ...rows.map((row) => keys.map((key) => String(row[key] ?? '')).join(' | ')),
    ].join('\n');
  }
  if (id === 'contrast-checker')
    return `Relative contrast is a screen preview. Colors ${text} and ${extra}.`;
  if (id === 'gradient-generator')
    return `linear-gradient(90deg, ${text || '#324378'}, ${extra || '#1f6b4e'})`;
  if (id === 'palette-generator')
    return [0, 20, 40, 60].map((amount) => `${text || '#324378'} tint ${amount}`).join('\n');
  if (id === 'box-shadow-generator') return 'box-shadow: 0 8px 24px rgb(0 0 0 / 18%);';
  if (id === 'border-radius-generator') return `border-radius: ${text || '16'}px;`;
  if (id === 'type-scale')
    return [0, 1, 2, 3, 4].map((step) => `${(16 * 1.25 ** step).toFixed(1)}px`).join('\n');
  if (id === 'clamp-generator') return `clamp(${text || '1rem'}, 2vw, ${extra || '2rem'})`;
  if (id === 'spacing-calculator')
    return [1, 2, 3, 4, 6, 8].map((step) => `${step * 8}px`).join('\n');
  if (id === 'color-picker') return text || '#324378';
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
    return JSON.stringify(JSON.parse(new TextDecoder().decode(decodeBase64(part))), null, 2);
  } catch {
    throw new Error(`The JWT ${label} could not be read.`);
  }
}
