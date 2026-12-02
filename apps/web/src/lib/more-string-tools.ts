import { amountInWords } from '@kitolune/processing-core';
import { randomInteger } from './numeric-tools';
import { keywords, summarize } from './document-formats';

// Second batch of text, developer, data, design and utility tools. Runs inside the string worker.

const lines = (text: string) => text.replace(/\r\n/g, '\n').split('\n');
const wordsOf = (text: string) =>
  text
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
const cap = (word: string) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();

function num(values: Record<string, string>, key: string, label: string): number {
  const raw = (values[key] ?? '').trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) throw new Error(`${label} must be a number.`);
  return value;
}

const money = (value: number) =>
  value.toLocaleString('en', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// Unicode styled alphabets: offsets into the Mathematical Alphanumeric Symbols block.
const styles: Record<string, [number, number, number | null]> = {
  'bold-text-generator': [0x1d400, 0x1d41a, 0x1d7ce],
  'italic-text-generator': [0x1d434, 0x1d44e, null],
  'cursive-text-generator': [0x1d4d0, 0x1d4ea, null],
};
const italicHoles: Record<string, string> = { h: 'ℎ' };

function styled(id: string, text: string): string {
  const [upper, lower, digit] = styles[id]!;
  return [...text]
    .map((char) => {
      const code = char.charCodeAt(0);
      if (id === 'italic-text-generator' && italicHoles[char]) return italicHoles[char];
      if (code >= 65 && code <= 90) return String.fromCodePoint(upper + code - 65);
      if (code >= 97 && code <= 122) return String.fromCodePoint(lower + code - 97);
      if (digit !== null && code >= 48 && code <= 57)
        return String.fromCodePoint(digit + code - 48);
      return char;
    })
    .join('');
}

const smallCaps: Record<string, string> = Object.fromEntries(
  [...'abcdefghijklmnopqrstuvwxyz'].map((char, index) => [
    char,
    [...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ'][index]!,
  ]),
);

const morse: Record<string, string> = {
  a: '.-',
  b: '-...',
  c: '-.-.',
  d: '-..',
  e: '.',
  f: '..-.',
  g: '--.',
  h: '....',
  i: '..',
  j: '.---',
  k: '-.-',
  l: '.-..',
  m: '--',
  n: '-.',
  o: '---',
  p: '.--.',
  q: '--.-',
  r: '.-.',
  s: '...',
  t: '-',
  u: '..-',
  v: '...-',
  w: '.--',
  x: '-..-',
  y: '-.--',
  z: '--..',
  0: '-----',
  1: '.----',
  2: '..---',
  3: '...--',
  4: '....-',
  5: '.....',
  6: '-....',
  7: '--...',
  8: '---..',
  9: '----.',
  '.': '.-.-.-',
  ',': '--..--',
  '?': '..--..',
  '!': '-.-.--',
  '/': '-..-.',
  '@': '.--.-.',
  '=': '-...-',
  '-': '-....-',
  '(': '-.--.',
  ')': '-.--.-',
};
const fromMorse = Object.fromEntries(Object.entries(morse).map(([key, code]) => [code, key]));

const crockford = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const base32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Encode(text: string): string {
  let bits = '';
  for (const byte of new TextEncoder().encode(text)) bits += byte.toString(2).padStart(8, '0');
  let out = '';
  for (let index = 0; index < bits.length; index += 5)
    out += base32[Number.parseInt(bits.slice(index, index + 5).padEnd(5, '0'), 2)];
  return out.padEnd(Math.ceil(out.length / 8) * 8, '=');
}

function base32Decode(text: string): string {
  const clean = text.replace(/=+$/, '').replace(/\s/g, '').toUpperCase();
  if (!/^[A-Z2-7]*$/.test(clean)) throw new Error('Base32 uses the letters A–Z and digits 2–7.');
  let bits = '';
  for (const char of clean) bits += base32.indexOf(char).toString(2).padStart(5, '0');
  const bytes = bits.match(/.{8}/g)?.map((byte) => Number.parseInt(byte, 2)) ?? [];
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes));
  } catch {
    throw new Error('These bytes are not valid UTF-8 text.');
  }
}

function ipv4(text: string): number {
  const parts = text.trim().split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255))
    throw new Error('Enter an IPv4 address such as 192.168.1.10.');
  return parts.reduce((sum, part) => sum * 256 + Number(part), 0);
}
const dotted = (value: number) =>
  [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');

function romanize(value: number): string {
  if (!Number.isInteger(value) || value < 1 || value > 3999)
    throw new Error('Roman numerals cover whole numbers from 1 to 3,999.');
  const table: Array<[number, string]> = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rest = value;
  let out = '';
  for (const [size, symbol] of table)
    while (rest >= size) {
      out += symbol;
      rest -= size;
    }
  return out;
}

function unroman(text: string): number {
  const clean = text.trim().toUpperCase();
  if (!/^[MDCLXVI]+$/.test(clean)) throw new Error('Use the letters M, D, C, L, X, V and I.');
  const values: Record<string, number> = { M: 1000, D: 500, C: 100, L: 50, X: 10, V: 5, I: 1 };
  let total = 0;
  for (let index = 0; index < clean.length; index += 1) {
    const value = values[clean[index]!]!;
    total += value < (values[clean[index + 1] ?? ''] ?? 0) ? -value : value;
  }
  if (romanize(total) !== clean) throw new Error(`${clean} is not a standard Roman numeral.`);
  return total;
}

function tsType(value: unknown, name: string, out: string[]): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) {
    const items = [...new Set(value.map((item) => tsType(item, name + 'Item', out)))];
    return items.length
      ? `${items.length > 1 ? `(${items.join(' | ')})` : items[0]}[]`
      : 'unknown[]';
  }
  if (typeof value === 'object') {
    const typeName = cap(name).replace(/[^\p{L}\p{N}_]/gu, '') || 'Item';
    const body = Object.entries(value as Record<string, unknown>)
      .map(([key, child]) => {
        const safe = /^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key);
        return `  ${safe}: ${tsType(child, key, out)};`;
      })
      .join('\n');
    out.push(`export interface ${typeName} {\n${body}\n}`);
    return typeName;
  }
  return typeof value;
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, sortKeys((value as Record<string, unknown>)[key])]),
    );
  return value;
}

const sqlValue = (value: unknown) =>
  value === null || value === undefined || value === ''
    ? 'NULL'
    : typeof value === 'number' || (typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value))
      ? String(value)
      : typeof value === 'boolean'
        ? value
          ? 'TRUE'
          : 'FALSE'
        : `'${String(value).replace(/'/g, "''")}'`;

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Not valid JSON: ${(error as Error).message}`, { cause: error });
  }
}

function insertRows(table: string, rows: Array<Record<string, unknown>>): string {
  const name = table.trim() || 'my_table';
  if (!/^[A-Za-z_][\w.]*$/.test(name)) throw new Error('Use a simple table name such as orders.');
  if (!rows.length) throw new Error('There are no rows to insert.');
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const quoted = columns.map((column) => `"${column.replace(/"/g, '""')}"`).join(', ');
  return rows
    .map(
      (row) =>
        `INSERT INTO ${name} (${quoted}) VALUES (${columns.map((column) => sqlValue(row[column])).join(', ')});`,
    )
    .join('\n');
}

function simpleCsv(text: string): Array<Record<string, string>> {
  const [head, ...body] = lines(text.trim()).filter(Boolean);
  if (!head) throw new Error('Paste a CSV table with a header row.');
  const split = (line: string) => {
    const cells: string[] = [];
    let cell = '';
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index]!;
      if (char === '"' && quoted && line[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = !quoted;
      else if (char === ',' && !quoted) {
        cells.push(cell);
        cell = '';
      } else cell += char;
    }
    return [...cells, cell];
  };
  const header = split(head);
  return body.map((line) => {
    const cells = split(line);
    return Object.fromEntries(header.map((column, index) => [column, cells[index] ?? '']));
  });
}

// A short, common, unambiguous word list for passphrases (2,048 bits would need a far longer list;
// the result states its own entropy so the strength is never overstated).
const wordList =
  `apple arrow atlas badge bagel baker balmy banjo beach berry bison blaze bloom blues bonus brave bread brick brook brush cabin cable camel candy canoe cargo cedar chalk charm chess cider cinema civic clay cliff cloud clover cobra comet coral cosmic cotton crane creek crisp crown cubic daisy dance delta denim depot diary disco dolphin donut dragon dream drift drum eagle earth easel echo elbow ember empire epic fable falcon fancy fern ferry fiber field flame flute focus forest fossil fox frost fudge galaxy garden gecko giant ginger glacier globe glow gold grape gravel harbor hazel hedge helmet heron honey horizon husky igloo index indigo island ivory jacket jade jazz jelly jewel jolly juice jungle kayak kettle kiwi koala ladder lagoon lamp lantern lava lemon level lilac lime linen lobster lotus lucky lunar magnet mango maple marble meadow melon meteor mint mocha monkey moose mosaic motor mural nectar needle nest noble nomad north nova oasis ocean olive omega onion opal orbit orchid otter oxygen paddle panda paper parade peach pearl pebble pepper piano pilot pixel planet plaza plum polar pony poppy prism pulse puzzle quartz quest quill rabbit radar rain ranch raven reef relay ribbon river robin rocket rose ruby saddle safari salad salmon sandal saturn scarf scout shell sierra silver sketch slate sonic spark spice spruce squid star stone storm sugar summit sunny swan tango tiger timber toast topaz tower tulip tundra turtle umbra unity valley velvet violet vivid voyage waffle walnut wave willow window winter wizard wolf yacht yodel zebra zephyr zinc`.split(
    ' ',
  );

const userAgentRules: Array<[string, RegExp]> = [
  ['Edge', /Edg\/([\d.]+)/],
  ['Opera', /OPR\/([\d.]+)/],
  ['Samsung Internet', /SamsungBrowser\/([\d.]+)/],
  ['Chrome', /(?:Chrome|CriOS)\/([\d.]+)/],
  ['Firefox', /(?:Firefox|FxiOS)\/([\d.]+)/],
  ['Safari', /Version\/([\d.]+).*Safari/],
];
const osRules: Array<[string, RegExp]> = [
  ['Windows', /Windows NT ([\d.]+)/],
  ['Android', /Android ([\d.]+)/],
  ['iOS', /(?:iPhone|iPad|iPod).*OS ([\d_]+)/],
  ['macOS', /Mac OS X ([\d_.]+)/],
  ['ChromeOS', /CrOS \S+ ([\d.]+)/],
  ['Linux', /Linux()/],
];

const headers: Record<string, string> = {
  accept: 'Media types the client can handle, e.g. text/html, application/json.',
  'accept-encoding': 'Compression the client understands, e.g. gzip, br.',
  'accept-language': 'Preferred languages, e.g. en-GB, en;q=0.8.',
  authorization: 'Credentials for the request, e.g. Bearer <token>.',
  'cache-control': 'Caching rules, e.g. no-store, max-age=3600.',
  'content-type': 'Media type of the body, e.g. application/json; charset=utf-8.',
  'content-length': 'Size of the body in bytes.',
  'content-security-policy': 'Allowed sources for scripts, styles, images and connections.',
  cookie: 'Cookies the client sends back to the server.',
  etag: 'Version identifier of a resource, used for conditional requests.',
  'if-none-match': 'Return 304 when the ETag still matches.',
  location: 'Target URL for redirects and newly created resources.',
  origin: 'Scheme, host and port that started a cross-origin request.',
  referer: 'Address of the page that linked to the request.',
  'set-cookie': 'Stores a cookie in the client.',
  'strict-transport-security': 'Tells browsers to use HTTPS only, e.g. max-age=63072000.',
  'user-agent': 'Client software name and version.',
  'access-control-allow-origin': 'Origins allowed to read a cross-origin response.',
  'x-content-type-options': 'nosniff stops browsers guessing a different content type.',
  'x-frame-options': 'DENY or SAMEORIGIN controls framing by other sites.',
  'retry-after': 'Seconds or a date to wait before retrying.',
  vary: 'Request headers that change the response, for caches.',
};

const gitignores: Record<string, string> = {
  node: 'node_modules/\nnpm-debug.log*\nyarn-error.log\n.pnpm-store/\ndist/\nbuild/\ncoverage/\n.env\n.env.*\n!.env.example',
  python:
    '__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\n.pytest_cache/\n.mypy_cache/\ndist/\nbuild/\n*.egg-info/',
  java: '*.class\n*.jar\ntarget/\nbuild/\n.gradle/\nout/',
  go: '/bin/\n*.exe\n*.test\n*.out\nvendor/',
  rust: '/target/\nCargo.lock\n**/*.rs.bk',
  macos: '.DS_Store\n.AppleDouble\n.LSOverride\n._*',
  windows: 'Thumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/',
  editors: '.vscode/\n.idea/\n*.swp\n*~',
};

const textRedactions: Array<[RegExp, string]> = [
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email]'],
  [/\b(?:\d[ -]?){13,19}\b/g, '[card]'],
  [/https?:\/\/[^\s]+/gi, '[link]'],
  [/\+?\d[\d().\-\s]{7,}\d/g, '[phone]'],
  [/\b\d{1,3}(?:\.\d{1,3}){3}\b/g, '[ip]'],
];

const caseIds = new Set([
  'camel-case',
  'pascal-case',
  'snake-case',
  'kebab-case',
  'constant-case',
  'dot-case',
  'path-case',
  'lowercase',
  'uppercase',
  'title-case',
  'sentence-case',
]);

function convertCase(id: string, text: string): string {
  return lines(text)
    .map((line) => {
      const words = wordsOf(line);
      switch (id) {
        case 'camel-case':
          return words.map((word, index) => (index ? cap(word) : word.toLowerCase())).join('');
        case 'pascal-case':
          return words.map(cap).join('');
        case 'snake-case':
          return words.join('_').toLowerCase();
        case 'kebab-case':
          return words.join('-').toLowerCase();
        case 'constant-case':
          return words.join('_').toUpperCase();
        case 'dot-case':
          return words.join('.').toLowerCase();
        case 'path-case':
          return words.join('/').toLowerCase();
        case 'lowercase':
          return line.toLowerCase();
        case 'uppercase':
          return line.toUpperCase();
        case 'title-case':
          return line.replace(/\p{L}[\p{L}'’]*/gu, (word, offset: number) =>
            offset && /^(a|an|and|as|at|but|by|for|in|of|on|or|the|to|vs?|via)$/i.test(word)
              ? word.toLowerCase()
              : cap(word),
          );
        default:
          return line
            .toLowerCase()
            .replace(/(^\s*\p{L}|[.!?]\s+\p{L})/gu, (match) => match.toUpperCase());
      }
    })
    .join('\n');
}

export function runMoreStringTool(
  id: string,
  text: string,
  values: Record<string, string>,
): string | undefined {
  if (caseIds.has(id)) return convertCase(id, text);
  if (id in styles) return styled(id, text);
  switch (id) {
    case 'text-summarizer': {
      const picked = summarize(text, Number(values.sentences ?? '5'));
      if (!picked.length) throw new Error('Paste a few full sentences to summarize.');
      return picked.join('\n\n');
    }
    case 'keyword-extractor': {
      const words = keywords(text, 20);
      if (!words.length) throw new Error('Paste more text: no word appears more than once.');
      return words.join('\n');
    }
    case 'remove-empty-lines':
      return lines(text)
        .filter((line) => line.trim())
        .join('\n');
    case 'shuffle-lines': {
      const list = lines(text);
      for (let index = list.length - 1; index > 0; index -= 1) {
        const other = randomInteger(0, index);
        [list[index], list[other]] = [list[other]!, list[index]!];
      }
      return list.join('\n');
    }
    case 'trim-whitespace':
      return lines(text)
        .map((line) => line.trim())
        .join('\n')
        .trim();
    case 'remove-extra-spaces':
      return lines(text)
        .map((line) => line.replace(/[ \t]{2,}/g, ' '))
        .join('\n');
    case 'strip-html-tags':
      return text
        .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
        .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr)>/gi, '\n')
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    case 'smart-quotes':
      return text
        .replace(/(^|[\s([{“‘-])"/g, '$1“')
        .replace(/"/g, '”')
        .replace(/(^|[\s([{“-])'/g, '$1‘')
        .replace(/'/g, '’')
        .replace(/--/g, '—')
        .replace(/\.\.\./g, '…');
    case 'extract-numbers':
      return text.match(/-?\d+(?:[.,]\d+)*/g)?.join('\n') || 'No numbers found.';
    case 'extract-mentions':
      return (
        [...new Set(text.match(/(?<![\w.])@[\w.]{1,30}\w/g) ?? [])].join('\n') ||
        'No mentions found.'
      );
    case 'line-numbers': {
      const list = lines(text);
      const width = String(list.length).length;
      return list.map((line, index) => `${String(index + 1).padStart(width)}  ${line}`).join('\n');
    }
    case 'duplicate-word-finder': {
      const counts = new Map<string, number>();
      for (const word of text.toLowerCase().match(/\p{L}[\p{L}'’]*/gu) ?? [])
        counts.set(word, (counts.get(word) ?? 0) + 1);
      const repeated = [...counts].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1]);
      const doubled = text.match(/\b(\p{L}+)\s+\1\b/giu) ?? [];
      return [
        doubled.length ? `Doubled words: ${doubled.join(', ')}` : 'Doubled words: none',
        ...repeated.slice(0, 50).map(([word, count]) => `${word}: ${count}×`),
      ].join('\n');
    }
    case 'markdown-toc': {
      const toc = lines(text)
        .map((line) => line.match(/^(#{1,6})\s+(.+?)\s*#*$/))
        .filter((match): match is RegExpMatchArray => Boolean(match))
        .map(([, hashes, title]) => {
          const anchor = title!
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s-]/gu, '')
            .trim()
            .replace(/\s+/g, '-');
          return `${'  '.repeat(hashes!.length - 1)}- [${title}](#${anchor})`;
        });
      return toc.join('\n') || 'No Markdown headings (# Title) found.';
    }
    case 'markdown-link-extractor':
      return (
        [...text.matchAll(/!?\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)]
          .map(
            ([match, label, url]) =>
              `${match.startsWith('!') ? 'Image' : 'Link'}: ${label || '(no text)'} → ${url}`,
          )
          .join('\n') || 'No Markdown links found.'
      );
    case 'strikethrough-text':
      return [...text].map((char) => (/\s/.test(char) ? char : `${char}̶`)).join('');
    case 'small-caps-text':
      return [...text.toLowerCase()].map((char) => smallCaps[char] ?? char).join('');
    case 'bubble-text':
      return [...text]
        .map((char) => {
          const code = char.charCodeAt(0);
          if (code >= 65 && code <= 90) return String.fromCodePoint(0x24b6 + code - 65);
          if (code >= 97 && code <= 122) return String.fromCodePoint(0x24d0 + code - 97);
          if (code >= 49 && code <= 57) return String.fromCodePoint(0x2460 + code - 49);
          return code === 48 ? '⓪' : char;
        })
        .join('');
    case 'fancy-to-plain-text':
      return text.normalize('NFKC').replace(/[̀-ͯ⃐-⃿]/g, '');
    case 'text-redactor':
      return textRedactions.reduce((out, [pattern, label]) => out.replace(pattern, label), text);
    case 'rot13':
      return text.replace(/[a-z]/gi, (char) => {
        const base = char <= 'Z' ? 65 : 97;
        return String.fromCharCode(((char.charCodeAt(0) - base + 13) % 26) + base);
      });
    case 'morse-code':
      return /^[\s.\-/]+$/.test(text.trim())
        ? text
            .trim()
            .split(/\s*\/\s*|\s{3,}/)
            .map((word) =>
              word
                .split(/\s+/)
                .map((code) => fromMorse[code] ?? '?')
                .join(''),
            )
            .join(' ')
        : text
            .toLowerCase()
            .split(/\s+/)
            .filter(Boolean)
            .map((word) =>
              [...word]
                .map((char) => morse[char] ?? '')
                .filter(Boolean)
                .join(' '),
            )
            .join(' / ');
    case 'base32-encoder':
      return values.direction === 'decode' ? base32Decode(text) : base32Encode(text);
    case 'binary-converter':
      return /^[01\s]+$/.test(text.trim())
        ? new TextDecoder().decode(
            Uint8Array.from(
              text
                .trim()
                .split(/\s+/)
                .map((byte) => Number.parseInt(byte, 2)),
            ),
          )
        : [...new TextEncoder().encode(text)]
            .map((byte) => byte.toString(2).padStart(8, '0'))
            .join(' ');
    case 'ascii-converter':
      return /^[\d\s,]+$/.test(text.trim())
        ? String.fromCodePoint(
            ...text
              .trim()
              .split(/[\s,]+/)
              .map(Number),
          )
        : [...text].map((char) => char.codePointAt(0)).join(' ');
    case 'octal-converter':
      return [...new TextEncoder().encode(text)]
        .map((byte) => byte.toString(8).padStart(3, '0'))
        .join(' ');
    case 'code-point-converter':
      return [...text]
        .map((char) => {
          const point = char.codePointAt(0)!;
          return `${char}  U+${point.toString(16).toUpperCase().padStart(4, '0')}  decimal ${point}  HTML &#${point};  JS \\u{${point.toString(16)}}`;
        })
        .slice(0, 500)
        .join('\n');
    case 'number-base-converter': {
      const from = Number(values.from ?? '10');
      const clean = text
        .trim()
        .toLowerCase()
        .replace(/^0[xbo]/, '');
      const digits = '0123456789abcdefghijklmnopqrstuvwxyz'.slice(0, from);
      if (!clean || [...clean].some((digit) => !digits.includes(digit)))
        throw new Error(`Enter a base-${from} number using ${digits.toUpperCase()}.`);
      const value = [...clean].reduce(
        (sum, digit) => sum * BigInt(from) + BigInt(digits.indexOf(digit)),
        0n,
      );
      return [
        `Binary: ${value.toString(2)}`,
        `Octal: ${value.toString(8)}`,
        `Decimal: ${value.toString(10)}`,
        `Hexadecimal: ${value.toString(16).toUpperCase()}`,
        `Base 36: ${value.toString(36).toUpperCase()}`,
      ].join('\n');
    }
    case 'regex-escape':
      return text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
    case 'url-cleaner':
    case 'utm-cleaner':
      return lines(text)
        .map((line) => {
          if (!line.trim()) return line;
          let url: URL;
          try {
            url = new URL(line.trim());
          } catch {
            return `${line.trim()}  (not a URL)`;
          }
          for (const key of [...url.searchParams.keys()])
            if (/^(utm_|fbclid|gclid|dclid|msclkid|mc_|igshid|_hs|ref_?src|yclid)/i.test(key))
              url.searchParams.delete(key);
          if (id === 'url-cleaner') url.hash = url.hash === '#' ? '' : url.hash;
          return url.href;
        })
        .join('\n');
    case 'query-string-parser': {
      const query = text
        .trim()
        .replace(/^[^?]*\?/, '')
        .replace(/#.*$/, '');
      const params = [...new URLSearchParams(query)];
      return (
        params.map(([key, value]) => `${key}: ${value || '(empty)'}`).join('\n') ||
        'No parameters found.'
      );
    }
    case 'user-agent': {
      const ua = text.trim();
      if (!ua) throw new Error('Paste a user agent string.');
      const browser = userAgentRules.find(([, pattern]) => pattern.test(ua));
      const os = osRules.find(([, pattern]) => pattern.test(ua));
      return [
        `Browser: ${browser ? `${browser[0]} ${ua.match(browser[1])![1]}` : 'Unknown'}`,
        `Engine: ${/Gecko\/\d/.test(ua) && /Firefox/.test(ua) ? 'Gecko' : /AppleWebKit/.test(ua) ? (/Chrome|CriOS|Edg/.test(ua) ? 'Blink' : 'WebKit') : 'Unknown'}`,
        `Operating system: ${os ? `${os[0]} ${(ua.match(os[1])![1] ?? '').replace(/_/g, '.')}`.trim() : 'Unknown'}`,
        `Device: ${/iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|iPhone|Android/i.test(ua) ? 'Phone' : 'Desktop'}`,
        `Bot: ${/bot|crawl|spider|slurp/i.test(ua) ? 'Yes' : 'No'}`,
      ].join('\n');
    }
    case 'semver-parser': {
      const match = text
        .trim()
        .match(/^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\w.-]+))?(?:\+([\w.-]+))?$/);
      if (!match) throw new Error('Enter a semantic version such as 2.4.1 or 1.0.0-beta.2.');
      const [, major, minor, patch, pre, build] = match;
      return [
        `Major: ${major}`,
        `Minor: ${minor}`,
        `Patch: ${patch}`,
        `Pre-release: ${pre ?? 'none'}`,
        `Build: ${build ?? 'none'}`,
        `Next patch: ${major}.${minor}.${Number(patch) + (pre ? 0 : 1)}`,
        `Next minor: ${major}.${Number(minor) + 1}.0`,
        `Next major: ${Number(major) + 1}.0.0`,
      ].join('\n');
    }
    case 'github-url-parser': {
      let url: URL;
      try {
        url = new URL(text.trim().replace(/^git@github\.com:/, 'https://github.com/'));
      } catch {
        throw new Error('Enter a GitHub URL such as https://github.com/owner/repo.');
      }
      const [owner, repo, kind, ref, ...path] = url.pathname.split('/').filter(Boolean);
      if (!/github\.com$/.test(url.hostname) || !owner)
        throw new Error('This is not a GitHub URL.');
      const name = repo?.replace(/\.git$/, '');
      return [
        `Owner: ${owner}`,
        `Repository: ${name ?? 'none'}`,
        `Type: ${kind ?? 'repository'}`,
        `Branch or ref: ${ref ?? 'default'}`,
        `Path: ${path.join('/') || 'none'}`,
        ...(name
          ? [
              `Clone (HTTPS): https://github.com/${owner}/${name}.git`,
              `Clone (SSH): git@github.com:${owner}/${name}.git`,
            ]
          : []),
      ].join('\n');
    }
    case 'sql-in-clause': {
      const items = text
        .split(/[\n,]+/)
        .map((item) => item.trim())
        .filter(Boolean);
      if (!items.length) throw new Error('Paste one value per line.');
      return `IN (${[...new Set(items)].map(sqlValue).join(', ')})`;
    }
    case 'sql-insert-generator':
    case 'csv-to-sql':
      return insertRows(values.table ?? '', simpleCsv(text));
    case 'json-to-sql': {
      const data = parseJson(text);
      const rows = Array.isArray(data) ? data : [data];
      if (rows.some((row) => !row || typeof row !== 'object' || Array.isArray(row)))
        throw new Error('Use a JSON object or an array of objects.');
      return insertRows(values.table ?? '', rows as Array<Record<string, unknown>>);
    }
    case 'json-sort-keys':
      return JSON.stringify(sortKeys(parseJson(text)), null, 2);
    case 'json-unflatten': {
      const flat = parseJson(text);
      if (!flat || typeof flat !== 'object' || Array.isArray(flat))
        throw new Error('Use a JSON object with dotted keys, such as {"user.name": "Ada"}.');
      const out: Record<string, unknown> = {};
      for (const [path, value] of Object.entries(flat)) {
        const keys = path.split('.');
        if (keys.some((key) => ['__proto__', 'constructor', 'prototype'].includes(key)))
          throw new Error('Keys named __proto__, constructor or prototype are refused.');
        let node = out;
        keys.slice(0, -1).forEach((key) => {
          node[key] ??= {};
          node = node[key] as Record<string, unknown>;
        });
        node[keys.at(-1)!] = value;
      }
      return JSON.stringify(out, null, 2);
    }
    case 'json-escape':
      return JSON.stringify(text).slice(1, -1);
    case 'json-unescape':
      try {
        return JSON.parse(`"${text.replace(/^"|"$/g, '')}"`) as string;
      } catch {
        throw new Error('This text has an invalid escape sequence.');
      }
    case 'json-to-typescript': {
      const out: string[] = [];
      const root = tsType(parseJson(text), values.name?.trim() || 'Root', out);
      return out.length ? out.join('\n\n') : `export type Root = ${root};`;
    }
    case 'json-path': {
      let node: unknown = parseJson(text);
      const path = (values.path ?? '').trim().replace(/^\$\.?/, '');
      for (const key of path.match(/[^.[\]]+/g) ?? []) {
        if (node === null || typeof node !== 'object' || !(key in node))
          throw new Error(`Nothing found at ${key}.`);
        node = (node as Record<string, unknown>)[key];
      }
      return JSON.stringify(node, null, 2);
    }
    case 'percentile-calculator': {
      const list = text
        .split(/[\s,;]+/)
        .filter(Boolean)
        .map(Number);
      if (!list.length || list.some((value) => !Number.isFinite(value)))
        throw new Error('Enter numbers separated by commas, spaces or lines.');
      const sorted = [...list].sort((a, b) => a - b);
      const at = (p: number) => {
        const rank = (p / 100) * (sorted.length - 1);
        const low = Math.floor(rank);
        return sorted[low]! + (sorted[Math.ceil(rank)]! - sorted[low]!) * (rank - low);
      };
      const wanted = values.percentile?.trim() ? num(values, 'percentile', 'Percentile') : null;
      if (wanted !== null && (wanted < 0 || wanted > 100))
        throw new Error('Percentile must be from 0 to 100.');
      return [
        ...(wanted !== null ? [`P${wanted}: ${Number(at(wanted).toFixed(6))}`] : []),
        ...[25, 50, 75, 90, 95, 99].map((p) => `P${p}: ${Number(at(p).toFixed(6))}`),
        `Count: ${sorted.length}`,
      ].join('\n');
    }
    case 'ulid-generator': {
      // 48-bit millisecond time, then 80 random bits, in Crockford base32 (26 characters).
      let time = Date.now();
      let head = '';
      for (let index = 0; index < 10; index += 1) {
        head = crockford[time % 32] + head;
        time = Math.floor(time / 32);
      }
      const random = crypto.getRandomValues(new Uint8Array(16));
      return head + [...random].map((byte) => crockford[byte % 32]).join('');
    }
    case 'subnet-calculator': {
      const [address, prefixText = '24'] = text.trim().split('/');
      const prefix = Number(prefixText);
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32)
        throw new Error('Use CIDR notation such as 192.168.1.0/24.');
      const ip = ipv4(address ?? '');
      const size = 2 ** (32 - prefix);
      const network = Math.floor(ip / size) * size;
      const broadcast = network + size - 1;
      return [
        `Network: ${dotted(network)}/${prefix}`,
        `Netmask: ${dotted(2 ** 32 - size)}`,
        `Wildcard: ${dotted(size - 1)}`,
        `Broadcast: ${dotted(broadcast)}`,
        `First host: ${dotted(prefix >= 31 ? network : network + 1)}`,
        `Last host: ${dotted(prefix >= 31 ? broadcast : broadcast - 1)}`,
        `Usable hosts: ${(prefix >= 31 ? size : size - 2).toLocaleString('en')}`,
        `Private range: ${/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(dotted(ip)) ? 'Yes' : 'No'}`,
      ].join('\n');
    }
    case 'ip-converter': {
      const input = text.trim();
      const value = /^\d+$/.test(input) ? Number(input) : ipv4(input);
      if (value > 2 ** 32 - 1) throw new Error('An IPv4 integer is at most 4,294,967,295.');
      return [
        `Dotted: ${dotted(value)}`,
        `Integer: ${value}`,
        `Hexadecimal: 0x${value.toString(16).toUpperCase().padStart(8, '0')}`,
        `Binary: ${dotted(value)
          .split('.')
          .map((part) => Number(part).toString(2).padStart(8, '0'))
          .join('.')}`,
        `IPv4-mapped IPv6: ::ffff:${dotted(value)}`,
      ].join('\n');
    }
    case 'px-to-rem': {
      const base = values.base?.trim() ? num(values, 'base', 'Root font size') : 16;
      if (base <= 0) throw new Error('Root font size must be above zero.');
      return text
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((item) => {
          const value = Number.parseFloat(item);
          if (!Number.isFinite(value)) return `${item}: not a number`;
          return /rem$/.test(item)
            ? `${item}: ${Number((value * base).toFixed(4))}px`
            : `${value}px: ${Number((value / base).toFixed(4))}rem`;
        })
        .join('\n');
    }
    case 'golden-ratio': {
      const value = Number(text.trim());
      if (!text.trim() || !Number.isFinite(value)) throw new Error('Enter a number.');
      const phi = (1 + Math.sqrt(5)) / 2;
      const round = (n: number) => Number(n.toFixed(3));
      return [
        `Larger part: ${round(value * phi)}`,
        `Smaller part: ${round(value / phi)}`,
        `Split ${value} as: ${round(value / phi)} + ${round(value - value / phi)}`,
        `Ratio: ${phi.toFixed(6)}`,
      ].join('\n');
    }
    case 'whitespace-visualizer':
      return text
        .replace(/ /g, '·')
        .replace(/\t/g, '→\t')
        .replace(/\u00a0/g, '⍽')
        .replace(/[\u200b-\u200d\ufeff]/g, '⟦zero-width⟧')
        .replace(/\r?\n/g, '¶\n');
    case 'git-branch-name': {
      const slug = text
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 50)
        .replace(/-$/, '');
      if (!slug) throw new Error('Describe the change, such as "Fix login timeout".');
      return `${values.prefix || 'feature'}/${slug}`;
    }
    case 'gitignore-generator': {
      const picked = text
        .toLowerCase()
        .split(/[\s,]+/)
        .filter(Boolean);
      const unknown = picked.filter((name) => !gitignores[name]);
      if (!picked.length || unknown.length)
        throw new Error(`Choose from: ${Object.keys(gitignores).join(', ')}.`);
      return picked.map((name) => `# ${name}\n${gitignores[name]}`).join('\n\n');
    }
    case 'http-headers-reference': {
      const query = text.trim().toLowerCase();
      const found = Object.entries(headers).filter(([name]) => !query || name.includes(query));
      return found.map(([name, about]) => `${name}: ${about}`).join('\n') || 'No matching header.';
    }
    case 'password-strength': {
      if (!text) throw new Error('Type a password to check. It never leaves this tab.');
      const pool =
        (/[a-z]/.test(text) ? 26 : 0) +
        (/[A-Z]/.test(text) ? 26 : 0) +
        (/\d/.test(text) ? 10 : 0) +
        (/[^a-zA-Z\d]/.test(text) ? 33 : 0);
      const repeats = /(.)\1{2,}|0123|1234|abcd|qwerty|password|letmein/i.test(text);
      const bits = Math.round(Math.log2(pool || 1) * [...text].length * (repeats ? 0.6 : 1));
      const rating = bits < 36 ? 'Weak' : bits < 60 ? 'Fair' : bits < 80 ? 'Strong' : 'Very strong';
      const seconds = 2 ** bits / 1e10;
      const time =
        seconds < 1
          ? 'under a second'
          : seconds < 3600
            ? `${Math.ceil(seconds / 60)} minutes`
            : seconds < 86400 * 365
              ? `${Math.ceil(seconds / 86400)} days`
              : seconds < 86400 * 365 * 1e6
                ? `${Math.ceil(seconds / (86400 * 365)).toLocaleString('en')} years`
                : 'over a million years';
      return [
        `Rating: ${rating}`,
        `Estimated entropy: ${bits} bits`,
        `Offline guessing at 10 billion/s: ${time}`,
        `Length: ${[...text].length}`,
        `Character types: ${[/[a-z]/, /[A-Z]/, /\d/, /[^a-zA-Z\d]/].filter((pattern) => pattern.test(text)).length} of 4`,
        `Common pattern: ${repeats ? 'Yes' : 'No'}`,
      ].join('\n');
    }
    case 'passphrase-generator': {
      const count = values.words?.trim() ? num(values, 'words', 'Word count') : 6;
      if (!Number.isInteger(count) || count < 3 || count > 12)
        throw new Error('Choose 3 to 12 words.');
      const words = Array.from(
        { length: count },
        () => wordList[randomInteger(0, wordList.length - 1)]!,
      );
      return [
        `Passphrase: ${words.join(values.separator || '-')}`,
        `Entropy: ${Math.floor(count * Math.log2(wordList.length))} bits (${wordList.length} words)`,
      ].join('\n');
    }
    case 'random-hex':
    case 'random-base64': {
      const size = values.bytes?.trim() ? num(values, 'bytes', 'Bytes') : 32;
      if (!Number.isInteger(size) || size < 1 || size > 1024)
        throw new Error('Choose 1 to 1,024 bytes.');
      const bytes = crypto.getRandomValues(new Uint8Array(size));
      return id === 'random-hex'
        ? [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
        : btoa(String.fromCharCode(...bytes));
    }
    case 'pin-generator': {
      const length = values.length?.trim() ? num(values, 'length', 'Length') : 6;
      const count = values.count?.trim() ? num(values, 'count', 'How many') : 5;
      if (!Number.isInteger(length) || length < 3 || length > 12)
        throw new Error('PINs are 3 to 12 digits.');
      if (!Number.isInteger(count) || count < 1 || count > 100)
        throw new Error('Make 1 to 100 PINs.');
      return Array.from({ length: count }, () =>
        Array.from({ length }, () => randomInteger(0, 9)).join(''),
      ).join('\n');
    }
    case 'compound-interest': {
      const principal = num(values, 'principal', 'Starting amount');
      const rate = num(values, 'rate', 'Annual rate') / 100;
      const years = num(values, 'years', 'Years');
      const monthly = values.monthly?.trim() ? num(values, 'monthly', 'Monthly contribution') : 0;
      const per = Number(values.compound ?? '12');
      if (years <= 0 || years > 100) throw new Error('Years must be from 0 to 100.');
      let balance = principal;
      let paid = principal;
      for (let month = 1; month <= Math.round(years * 12); month += 1) {
        balance += monthly;
        paid += monthly;
        if (month % (12 / per) === 0) balance *= 1 + rate / per;
      }
      return [
        `Final balance: ${money(balance)}`,
        `Total contributed: ${money(paid)}`,
        `Interest earned: ${money(balance - paid)}`,
        `Growth: ${((balance / Math.max(paid, 1e-9) - 1) * 100).toFixed(1)}%`,
      ].join('\n');
    }
    case 'cagr-calculator': {
      const start = num(values, 'start', 'Starting value');
      const end = num(values, 'end', 'Ending value');
      const years = num(values, 'years', 'Years');
      if (start <= 0 || end <= 0 || years <= 0)
        throw new Error('Values and years must be above zero.');
      const cagr = (end / start) ** (1 / years) - 1;
      return [
        `CAGR: ${(cagr * 100).toFixed(2)}%`,
        `Total growth: ${((end / start - 1) * 100).toFixed(2)}%`,
        `Multiple: ${(end / start).toFixed(3)}×`,
      ].join('\n');
    }
    case 'inflation-calculator': {
      const amount = num(values, 'amount', 'Amount');
      const rate = num(values, 'rate', 'Inflation rate') / 100;
      const years = num(values, 'years', 'Years');
      const factor = (1 + rate) ** years;
      return [
        `Future cost of the same goods: ${money(amount * factor)}`,
        `Buying power of ${money(amount)} then: ${money(amount / factor)}`,
        `Cumulative inflation: ${((factor - 1) * 100).toFixed(2)}%`,
      ].join('\n');
    }
    case 'savings-goal': {
      const goal = num(values, 'goal', 'Goal');
      const current = values.current?.trim() ? num(values, 'current', 'Saved so far') : 0;
      const months = num(values, 'months', 'Months');
      const rate = (values.rate?.trim() ? num(values, 'rate', 'Annual rate') : 0) / 1200;
      if (months <= 0) throw new Error('Months must be above zero.');
      const grown = current * (1 + rate) ** months;
      const monthly = rate
        ? ((goal - grown) * rate) / ((1 + rate) ** months - 1)
        : (goal - current) / months;
      return [
        `Save each month: ${money(Math.max(0, monthly))}`,
        `Save each week: ${money(Math.max(0, (monthly * 12) / 52))}`,
        `Total you put in: ${money(Math.max(0, monthly) * months + current)}`,
      ].join('\n');
    }
    case 'rule-of-72': {
      const rate = Number(text.trim());
      if (!text.trim() || !Number.isFinite(rate) || rate <= 0)
        throw new Error('Enter an annual rate above zero, such as 8.');
      return [
        `Rule of 72: ${(72 / rate).toFixed(1)} years to double`,
        `Exact: ${(Math.log(2) / Math.log(1 + rate / 100)).toFixed(2)} years`,
        `To triple: ${(Math.log(3) / Math.log(1 + rate / 100)).toFixed(2)} years`,
      ].join('\n');
    }
    case 'split-bill': {
      const total = num(values, 'total', 'Bill total');
      const people = num(values, 'people', 'People');
      const tip = values.tip?.trim() ? num(values, 'tip', 'Tip') : 0;
      if (!Number.isInteger(people) || people < 1)
        throw new Error('People must be a whole number of at least 1.');
      const withTip = total * (1 + tip / 100);
      return [
        `Each person pays: ${money(withTip / people)}`,
        `Tip: ${money(withTip - total)}`,
        `Total with tip: ${money(withTip)}`,
      ].join('\n');
    }
    case 'roman-numerals': {
      const input = text.trim();
      return /^\d+$/.test(input) ? romanize(Number(input)) : String(unroman(input));
    }
    case 'number-to-words':
      return amountInWords({ amount: text.trim(), mode: 'words' });
    case 'random-picker': {
      const items = lines(text)
        .map((line) => line.trim())
        .filter(Boolean);
      if (!items.length) throw new Error('Enter one choice per line.');
      const count = Math.min(
        items.length,
        values.count?.trim() ? num(values, 'count', 'How many') : 1,
      );
      for (let index = items.length - 1; index > 0; index -= 1) {
        const other = randomInteger(0, index);
        [items[index], items[other]] = [items[other]!, items[index]!];
      }
      return items.slice(0, Math.max(1, count)).join('\n');
    }
    case 'relative-time': {
      const date = new Date(text.trim());
      if (!text.trim() || Number.isNaN(date.getTime()))
        throw new Error('Enter a date such as 2027-01-01 or 2026-12-25T18:00.');
      const seconds = (date.getTime() - Date.now()) / 1000;
      const format = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
      const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
        ['year', 31_536_000],
        ['month', 2_592_000],
        ['week', 604_800],
        ['day', 86_400],
        ['hour', 3600],
        ['minute', 60],
        ['second', 1],
      ];
      const [unit, size] = units.find(([, size]) => Math.abs(seconds) >= size) ?? units.at(-1)!;
      return [
        `Relative: ${format.format(Math.round(seconds / size), unit)}`,
        `Days: ${(seconds / 86400).toFixed(1)}`,
        `Weeks: ${(seconds / 604800).toFixed(1)}`,
        `Hours: ${Math.round(seconds / 3600).toLocaleString('en')}`,
      ].join('\n');
    }
    case 'iso-8601-formatter': {
      const input = text.trim();
      const date = !input
        ? new Date()
        : /^\d+$/.test(input)
          ? new Date(Number(input) * (input.length > 10 ? 1 : 1000))
          : new Date(input);
      if (Number.isNaN(date.getTime())) throw new Error('Enter a date, a time or Unix seconds.');
      const iso = date.toISOString();
      const week = (() => {
        const day = new Date(
          Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
        );
        day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
        const start = Date.UTC(day.getUTCFullYear(), 0, 1);
        return `${day.getUTCFullYear()}-W${String(Math.ceil(((day.getTime() - start) / 86400000 + 1) / 7)).padStart(2, '0')}`;
      })();
      return [
        `Date and time (UTC): ${iso}`,
        `Date: ${iso.slice(0, 10)}`,
        `Time: ${iso.slice(11, 19)}Z`,
        `Week date: ${week}-${date.getUTCDay() || 7}`,
        `Ordinal date: ${date.getUTCFullYear()}-${String(Math.floor((date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000) + 1).padStart(3, '0')}`,
        `Basic format: ${iso.replace(/[-:]/g, '').replace(/\.\d+/, '')}`,
      ].join('\n');
    }
    case 'calorie-calculator': {
      const weight = num(values, 'weight', 'Weight (kg)');
      const height = num(values, 'height', 'Height (cm)');
      const age = num(values, 'age', 'Age');
      const activity = Number(values.activity ?? '1.2');
      if (weight <= 0 || height <= 0 || age <= 0)
        throw new Error('Weight, height and age must be above zero.');
      // Mifflin–St Jeor resting energy.
      const bmr = 10 * weight + 6.25 * height - 5 * age + (values.sex === 'female' ? -161 : 5);
      const daily = bmr * activity;
      return [
        `Maintain weight: ${Math.round(daily)} kcal/day`,
        `Resting (BMR): ${Math.round(bmr)} kcal/day`,
        `Mild loss (−0.25 kg/week): ${Math.round(daily - 275)} kcal/day`,
        `Loss (−0.5 kg/week): ${Math.round(daily - 550)} kcal/day`,
        `Gain (+0.25 kg/week): ${Math.round(daily + 275)} kcal/day`,
      ].join('\n');
    }
    case 'fuel-cost-calculator': {
      const distance = num(values, 'distance', 'Distance');
      const economy = num(values, 'economy', 'Fuel use per 100');
      const price = num(values, 'price', 'Fuel price');
      const fuel = (distance * economy) / 100;
      return [
        `Trip cost: ${money(fuel * price)}`,
        `Fuel needed: ${fuel.toFixed(2)}`,
        `Cost per unit of distance: ${money((economy * price) / 100)}`,
      ].join('\n');
    }
    case 'electricity-cost-calculator': {
      const watts = num(values, 'watts', 'Power (W)');
      const hours = num(values, 'hours', 'Hours per day');
      const price = num(values, 'price', 'Price per kWh');
      const kwh = (watts * hours) / 1000;
      return [
        `Per day: ${money(kwh * price)} (${kwh.toFixed(2)} kWh)`,
        `Per month: ${money(kwh * price * 30)}`,
        `Per year: ${money(kwh * price * 365)} (${(kwh * 365).toFixed(1)} kWh)`,
      ].join('\n');
    }
    case 'text-shadow-generator': {
      const x = num(values, 'x', 'X offset');
      const y = num(values, 'y', 'Y offset');
      const blur = num(values, 'blur', 'Blur');
      const color = values.color?.trim() || '#000000';
      if (!/^#[0-9a-f]{6}$/i.test(color))
        throw new Error('Use a 6-digit hex color, such as #324378.');
      const opacity = values.opacity?.trim() ? num(values, 'opacity', 'Opacity') : 40;
      const alpha = Math.round(Math.min(100, Math.max(0, opacity)) * 2.55)
        .toString(16)
        .padStart(2, '0');
      return `text-shadow: ${x}px ${y}px ${blur}px ${color}${alpha};`;
    }
    case 'css-blob-generator': {
      const corners = Array.from({ length: 8 }, () => randomInteger(25, 75));
      return `border-radius: ${corners.slice(0, 4).join('% ')}% / ${corners.slice(4).join('% ')}%;`;
    }
    case 'neo-brutalism-generator': {
      const offset = values.offset?.trim() ? num(values, 'offset', 'Shadow offset') : 6;
      const color = values.color?.trim() || '#ffd43b';
      if (!/^#[0-9a-f]{6}$/i.test(color))
        throw new Error('Use a 6-digit hex color, such as #ffd43b.');
      return `background: ${color};\nborder: 3px solid #111111;\nborder-radius: 8px;\nbox-shadow: ${offset}px ${offset}px 0 #111111;`;
    }
    default:
      return undefined;
  }
}
