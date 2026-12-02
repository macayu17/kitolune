import { parse as parseYaml, parseDocument, stringify as toYaml } from 'yaml';
import { randomInteger } from './numeric-tools';

// Third batch of string tools: social posts, Markdown and HTML text, data generators and
// developer converters. Runs inside the network-locked string worker.

const lines = (text: string) => text.replace(/\r\n?/g, '\n').split('\n');

function num(
  values: Record<string, string>,
  key: string,
  label: string,
  fallback?: number,
): number {
  const raw = (values[key] ?? '').trim();
  if (!raw && fallback !== undefined) return fallback;
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) throw new Error(`${label} must be a number.`);
  return value;
}

const graphemes = (text: string) =>
  [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text)].length;

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Not valid JSON: ${(error as Error).message}`, { cause: error });
  }
}

function yaml(text: string): unknown {
  const doc = parseDocument(text, { prettyErrors: true, merge: true });
  if (doc.errors.length)
    throw new Error(`Not valid YAML: ${doc.errors[0]!.message.split('\n')[0]}`);
  return doc.toJS({ maxAliasCount: 100 });
}

// ---------- social ----------

const platforms: Array<[string, number, boolean]> = [
  ['X (Twitter)', 280, true],
  ['Bluesky', 300, false],
  ['Threads', 500, false],
  ['Mastodon', 500, false],
  ['Instagram caption', 2200, false],
  ['TikTok caption', 2200, false],
  ['LinkedIn post', 3000, false],
  ['YouTube title', 100, false],
  ['YouTube description', 5000, false],
];

function socialCount(text: string): string {
  const plain = graphemes(text);
  // X counts every link as 23 characters.
  const xLength = graphemes(text.replace(/https?:\/\/\S+/g, 'x'.repeat(23)));
  return [
    `Characters: ${plain}`,
    ...platforms.map(([name, limit, x]) => {
      const used = x ? xLength : plain;
      return `${name}: ${used} / ${limit} (${used <= limit ? `${limit - used} left` : `${used - limit} over`})`;
    }),
  ].join('\n');
}

function splitThread(text: string, limit: number, numbered: boolean): string {
  if (!(limit >= 50 && limit <= 5000)) throw new Error('Choose a post length from 50 to 5,000.');
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) throw new Error('Paste the text to split into posts.');
  const room = limit - (numbered ? 8 : 0);
  const posts: string[] = [];
  let current = '';
  for (const word of words) {
    if (graphemes(word) > room) throw new Error(`One word is longer than ${room} characters.`);
    const next = current ? `${current} ${word}` : word;
    if (graphemes(next) > room) {
      posts.push(current);
      current = word;
    } else current = next;
  }
  if (current) posts.push(current);
  return posts
    .map((post, index) => (numbered ? `${post} ${index + 1}/${posts.length}` : post))
    .join('\n\n---\n\n');
}

function hashtags(text: string): string {
  const tags = text
    .split(/[,\n#]+/)
    .map((phrase) =>
      phrase
        .trim()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map((word, index) => (index ? word.charAt(0).toUpperCase() + word.slice(1) : word))
        .join(''),
    )
    .filter(Boolean);
  const unique = tags.filter(
    (tag, index) => tags.findIndex((other) => other.toLowerCase() === tag.toLowerCase()) === index,
  );
  if (!unique.length)
    throw new Error('Enter words or phrases, one per line or separated by commas.');
  return [
    unique
      .slice(0, 30)
      .map((tag) => `#${tag}`)
      .join(' '),
    ...(unique.length > 30
      ? ['', `Kept the first 30 of ${unique.length}: Instagram allows 30 hashtags.`]
      : []),
  ].join('\n');
}

// U+2800 is a blank Braille cell: apps that collapse empty lines keep it, so spacing survives.
const keepBlankLines = (text: string) =>
  lines(text)
    .map((line) => line.trimEnd() || '\u2800')
    .join('\n')
    .replace(/^(\u2800\n)+|(\n\u2800)+$/g, '');

// ---------- text ----------

function htmlToMarkdown(html: string): string {
  const decode = (text: string) =>
    text
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&amp;/g, '&');
  let out = html
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(
      /<pre[^>]*>(?:\s*<code[^>]*>)?([\s\S]*?)(?:<\/code>\s*)?<\/pre>/gi,
      (_, code: string) => `\n\n\`\`\`\n${decode(code.replace(/<[^>]+>/g, ''))}\n\`\`\`\n\n`,
    )
    .replace(
      /<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi,
      (_, level: string, body: string) => `\n\n${'#'.repeat(Number(level))} ${body.trim()}\n\n`,
    )
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<img\b[^>]*?src="([^"]*)"[^>]*?(?:alt="([^"]*)")?[^>]*>/gi, '![$2]($1)')
    .replace(
      /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi,
      (_, body: string) =>
        `\n\n${body
          .replace(/<[^>]+>/g, '')
          .trim()
          .replace(/^/gm, '> ')}\n\n`,
    )
    .replace(/<hr[^>]*>/gi, '\n\n---\n\n')
    .replace(/<br\s*\/?>/gi, '  \n');
  // Lists: number ordered items, bullet the rest.
  out = out.replace(/<ol[^>]*>([\s\S]*?)<\/ol>/gi, (_, body: string) => {
    let n = 0;
    return `\n\n${body.replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (__, item: string) => `${(n += 1)}. ${item.trim()}\n`)}\n`;
  });
  out = out
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, (_, item: string) => `- ${item.trim()}\n`)
    .replace(/<\/?(ul|ol)[^>]*>/gi, '\n')
    .replace(/<\/(p|div|section|article|tr|table)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decode(out)
    .replace(/[ \t]+\n/g, (match) => (match.startsWith('  ') ? '  \n' : '\n'))
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatMarkdown(text: string): string {
  let fence = false;
  const out: string[] = [];
  for (const raw of lines(text)) {
    if (/^\s*(```|~~~)/.test(raw)) fence = !fence;
    if (fence || /^\s*(```|~~~)/.test(raw)) {
      out.push(raw);
      continue;
    }
    let line = raw.replace(/\s+$/, (space) => (space.length >= 2 && raw.trim() ? '  ' : ''));
    line = line.replace(/^(#{1,6})(?=[^#\s])/, '$1 ').replace(/^(#{1,6}\s+.*?)\s*#+\s*$/, '$1');
    line = line.replace(/^(\s*)[*+]\s+/, '$1- ');
    const heading = /^#{1,6}\s/.test(line);
    if (heading && out.length && out.at(-1) !== '') out.push('');
    out.push(line);
    if (heading) out.push('');
  }
  return `${out
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()}\n`;
}

function repeatedPhrases(text: string): string {
  const words = text.toLowerCase().match(/\p{L}[\p{L}'’-]*/gu) ?? [];
  const bySize = new Map<number, Map<string, number>>();
  for (let size = 3; size <= 13; size += 1) {
    const counts = new Map<string, number>();
    for (let index = 0; index + size <= words.length; index += 1) {
      const phrase = words.slice(index, index + size).join(' ');
      counts.set(phrase, (counts.get(phrase) ?? 0) + 1);
    }
    bySize.set(size, new Map([...counts].filter(([, count]) => count > 1)));
  }
  // Keep a phrase only if no one-word-longer phrase repeats just as often (a maximal repeat).
  const found: Array<[string, number]> = [];
  for (let size = 3; size <= 12; size += 1)
    for (const [phrase, count] of bySize.get(size)!)
      if (![...bySize.get(size + 1)!].some(([longer, n]) => n === count && longer.includes(phrase)))
        found.push([phrase, count]);
  return (
    found
      .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
      .slice(0, 40)
      .map(([phrase, count]) => `${count}× ${phrase}`)
      .join('\n') || 'No phrase of three or more words appears twice.'
  );
}

const alphabets: Array<[string, number, number, number | null]> = [
  ['Bold', 0x1d400, 0x1d41a, 0x1d7ce],
  ['Italic', 0x1d434, 0x1d44e, null],
  ['Bold italic', 0x1d468, 0x1d482, null],
  ['Script', 0x1d4d0, 0x1d4ea, null],
  ['Fraktur', 0x1d56c, 0x1d586, null],
  ['Double-struck', 0x1d538, 0x1d552, 0x1d7d8],
  ['Sans bold', 0x1d5d4, 0x1d5ee, 0x1d7ec],
  ['Monospace', 0x1d670, 0x1d68a, 0x1d7f6],
];
// Letters the Mathematical Alphanumeric block leaves out, which live in Letterlike Symbols.
const holes: Record<string, string> = {
  'Italic:h': 'ℎ',
  'Double-struck:C': 'ℂ',
  'Double-struck:H': 'ℍ',
  'Double-struck:N': 'ℕ',
  'Double-struck:P': 'ℙ',
  'Double-struck:Q': 'ℚ',
  'Double-struck:R': 'ℝ',
  'Double-struck:Z': 'ℤ',
};
const flip: Record<string, string> = Object.fromEntries(
  [...'abcdefghijklmnopqrstuvwxyz'].map((char, index) => [
    char,
    [...'ɐqɔpǝɟƃɥᴉɾʞlɯuodbɹsʇnʌʍxʎz'][index]!,
  ]),
);

function fancyText(text: string): string {
  const input = text.trim().slice(0, 200);
  if (!input) throw new Error('Type the text to style.');
  const styled = (name: string, upper: number, lower: number, digit: number | null) =>
    [...input]
      .map((char) => {
        const code = char.charCodeAt(0);
        if (holes[`${name}:${char}`]) return holes[`${name}:${char}`];
        if (code >= 65 && code <= 90) return String.fromCodePoint(upper + code - 65);
        if (code >= 97 && code <= 122) return String.fromCodePoint(lower + code - 97);
        if (digit !== null && code >= 48 && code <= 57)
          return String.fromCodePoint(digit + code - 48);
        return char;
      })
      .join('');
  return [
    ...alphabets.map(
      ([name, upper, lower, digit]) => `${name}: ${styled(name, upper, lower, digit)}`,
    ),
    `Upside down: ${[...input.toLowerCase()]
      .reverse()
      .map((char) => flip[char] ?? char)
      .join('')}`,
    `Strikethrough: ${[...input].map((char) => (/\s/.test(char) ? char : `${char}\u0336`)).join('')}`,
    `Underline: ${[...input].map((char) => (/\s/.test(char) ? char : `${char}\u0332`)).join('')}`,
  ].join('\n');
}

// ---------- data ----------

function csvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/\r\n?/g, '\n');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += char;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((value) => value.trim()));
}

const csvCell = (value: string) =>
  /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
const toCsv = (rows: string[][]) => rows.map((row) => row.map(csvCell).join(',')).join('\n');

function column(
  rows: string[][],
  values: Record<string, string>,
  key: string,
  label: string,
): number {
  const raw = (values[key] ?? '').trim();
  const header = rows[0] ?? [];
  const byName = header.findIndex((name) => name.trim().toLowerCase() === raw.toLowerCase());
  const index = byName >= 0 ? byName : Number(raw) - 1;
  if (!Number.isInteger(index) || index < 0 || index >= header.length)
    throw new Error(`${label}: use a column number from 1 to ${header.length} or a header name.`);
  return index;
}

function schemaOf(value: unknown): Record<string, unknown> {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) {
    const items = value.map(schemaOf);
    const kinds = [...new Set(items.map((item) => JSON.stringify(item)))];
    return {
      type: 'array',
      ...(items.length
        ? {
            items: kinds.length === 1 ? items[0] : { anyOf: kinds.map((kind) => JSON.parse(kind)) },
          }
        : {}),
    };
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>);
    return {
      type: 'object',
      properties: Object.fromEntries(entries.map(([key, child]) => [key, schemaOf(child)])),
      required: entries.map(([key]) => key),
      additionalProperties: false,
    };
  }
  if (typeof value === 'number') return { type: Number.isInteger(value) ? 'integer' : 'number' };
  if (typeof value === 'string') {
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(value))
      return { type: 'string', format: 'date-time' };
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return { type: 'string', format: 'date' };
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { type: 'string', format: 'email' };
    if (/^https?:\/\//.test(value)) return { type: 'string', format: 'uri' };
    return { type: 'string' };
  }
  return { type: typeof value };
}

const firstNames =
  'Ada Alan Amara Ana Aiko Ben Chen Dara Diego Elif Emma Farah Felix Grace Hana Ian Ines Jamal Jun Kai Lena Liam Lucia Maya Mei Noah Nora Omar Priya Rafael Ravi Sara Sofia Tariq Theo Uma Victor Yara Yusuf Zoe'.split(
    ' ',
  );
const lastNames =
  'Ahmed Brown Chen Costa Dubois Evans Fischer Garcia Haddad Ito Jensen Kaur Kim Kowalski Lee Martin Meyer Mori Nguyen Novak Okafor Patel Rossi Santos Schmidt Silva Singh Smith Tanaka Wong'.split(
    ' ',
  );
const cities =
  'Amsterdam Austin Berlin Bogotá Cairo Cape Town Dublin Jakarta Lagos Lisbon London Madrid Melbourne Mumbai Nairobi Osaka Paris Seoul Singapore Stockholm Toronto Vienna'.split(
    ' ',
  );
const pick = <T>(list: T[]) => list[randomInteger(0, list.length - 1)]!;

function mockRows(count: number): Array<Record<string, string | number | boolean>> {
  if (!Number.isInteger(count) || count < 1 || count > 1000)
    throw new Error('Make 1 to 1,000 rows.');
  return Array.from({ length: count }, (_, index) => {
    const first = pick(firstNames);
    const last = pick(lastNames);
    const day = new Date(Date.UTC(2020, 0, 1) + randomInteger(0, 6 * 365) * 86_400_000);
    return {
      id: index + 1,
      name: `${first} ${last}`,
      email: `${first}.${last}${randomInteger(1, 99)}@example.com`.toLowerCase(),
      city: pick(cities),
      signup_date: day.toISOString().slice(0, 10),
      orders: randomInteger(0, 40),
      balance: Number((randomInteger(0, 500_000) / 100).toFixed(2)),
      active: randomInteger(0, 3) > 0,
    };
  });
}

// ---------- developer ----------

function shellWords(command: string): string[] {
  const words: string[] = [];
  let word = '';
  let quote: string | null = null;
  let started = false;
  const source = command.replace(/\\\r?\n/g, ' ');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index]!;
    if (quote) {
      if (char === quote) quote = null;
      else if (char === '\\' && quote === '"' && /["\\$`]/.test(source[index + 1] ?? ''))
        word += source[(index += 1)];
      else word += char;
    } else if (char === '"' || char === "'") {
      quote = char;
      started = true;
    } else if (char === '\\') {
      word += source[(index += 1)] ?? '';
      started = true;
    } else if (/\s/.test(char)) {
      if (started || word) words.push(word);
      word = '';
      started = false;
    } else {
      word += char;
      started = true;
    }
  }
  if (quote) throw new Error('A quote in the command is not closed.');
  if (started || word) words.push(word);
  return words;
}

type Request = {
  method: string;
  url: string;
  headers: Array<[string, string]>;
  body?: string;
  user?: string;
};

function parseCurl(command: string): Request {
  const words = shellWords(command.trim());
  if (words[0] !== 'curl') throw new Error('Paste a command that starts with curl.');
  const request: Request = { method: '', url: '', headers: [] };
  for (let index = 1; index < words.length; index += 1) {
    const word = words[index]!;
    const next = () => {
      const value = words[(index += 1)];
      if (value === undefined) throw new Error(`${word} needs a value.`);
      return value;
    };
    if (word === '-X' || word === '--request') request.method = next().toUpperCase();
    else if (word === '-H' || word === '--header') {
      const header = next();
      const colon = header.indexOf(':');
      if (colon > 0)
        request.headers.push([header.slice(0, colon).trim(), header.slice(colon + 1).trim()]);
    } else if (['-d', '--data', '--data-raw', '--data-binary', '--data-ascii'].includes(word))
      request.body = request.body ? `${request.body}&${next()}` : next();
    else if (word === '--json') {
      request.body = next();
      request.headers.push(['Content-Type', 'application/json'], ['Accept', 'application/json']);
    } else if (word === '-u' || word === '--user') request.user = next();
    else if (word === '-A' || word === '--user-agent') request.headers.push(['User-Agent', next()]);
    else if (word === '-b' || word === '--cookie') request.headers.push(['Cookie', next()]);
    else if (word === '--url') request.url = next();
    else if (/^-/.test(word)) {
      if (
        [
          '-o',
          '--output',
          '-w',
          '--write-out',
          '-m',
          '--max-time',
          '--connect-timeout',
          '-e',
          '--referer',
        ].includes(word)
      )
        next();
    } else if (!request.url) request.url = word;
  }
  if (!request.url) throw new Error('The command has no URL.');
  request.method ||= request.body !== undefined ? 'POST' : 'GET';
  if (request.user) request.headers.push(['Authorization', `Basic ${btoa(request.user)}`]);
  return request;
}

const isJson = (request: Request) =>
  request.headers.some(([name, value]) => /^content-type$/i.test(name) && /json/i.test(value));

function toFetch({ method, url, headers, body }: Request): string {
  const options = [
    `  method: '${method}',`,
    ...(headers.length
      ? [
          `  headers: {\n${headers.map(([n, v]) => `    ${JSON.stringify(n)}: ${JSON.stringify(v)},`).join('\n')}\n  },`,
        ]
      : []),
    ...(body !== undefined ? [`  body: ${JSON.stringify(body)},`] : []),
  ];
  return `const response = await fetch(${JSON.stringify(url)}, {\n${options.join('\n')}\n});\nconst data = await response.${headers.some(([n, v]) => /^accept$/i.test(n) && /json/.test(v)) ? 'json' : 'text'}();`;
}

function toAxios(request: Request): string {
  const data =
    request.body !== undefined && isJson(request)
      ? (() => {
          try {
            return JSON.stringify(JSON.parse(request.body!), null, 2).replace(/\n/g, '\n  ');
          } catch {
            return JSON.stringify(request.body);
          }
        })()
      : JSON.stringify(request.body);
  return `import axios from 'axios';\n\nconst response = await axios({\n  method: '${request.method.toLowerCase()}',\n  url: ${JSON.stringify(request.url)},${request.headers.length ? `\n  headers: {\n${request.headers.map(([n, v]) => `    ${JSON.stringify(n)}: ${JSON.stringify(v)},`).join('\n')}\n  },` : ''}${request.body !== undefined ? `\n  data: ${data},` : ''}\n});\nconsole.log(response.data);`;
}

function toPython(request: Request): string {
  const py = (value: string) => JSON.stringify(value);
  return `import requests\n\nresponse = requests.request(\n    ${py(request.method)},\n    ${py(request.url)},${request.headers.length ? `\n    headers={\n${request.headers.map(([n, v]) => `        ${py(n)}: ${py(v)},`).join('\n')}\n    },` : ''}${request.body !== undefined ? `\n    data=${py(request.body)},` : ''}\n)\nprint(response.status_code, response.text)`;
}

function toHttpie(request: Request): string {
  const quote = (value: string) =>
    /^[\w@%+=:,./-]+$/.test(value) ? value : `'${value.replace(/'/g, "'\\''")}'`;
  return [
    `http ${request.method} ${quote(request.url)}`,
    ...request.headers.map(([n, v]) => quote(`${n}:${v}`)),
    ...(request.body !== undefined ? [`--raw ${quote(request.body)}`] : []),
  ].join(' \\\n  ');
}

function toCurl(request: Request): string {
  const quote = (value: string) => `'${value.replace(/'/g, "'\\''")}'`;
  return [
    `curl -X ${request.method} ${quote(request.url)}`,
    ...request.headers.map(([n, v]) => `-H ${quote(`${n}: ${v}`)}`),
    ...(request.body ? [`--data-raw ${quote(request.body)}`] : []),
  ].join(' \\\n  ');
}

/** Well-formedness check and pretty printer for XML. Not a schema validator. */
function xmlTokens(text: string): Array<{ kind: string; value: string; name?: string }> {
  const tokens: Array<{ kind: string; value: string; name?: string }> = [];
  const pattern =
    /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>[]*(?:\[[\s\S]*?\])?\s*>|<\/?[^\s<>/!?][^<>]*?\/?>|[^<]+|</g;
  for (const [value] of text.matchAll(pattern)) {
    if (value === '<') throw new Error('A < is not part of a tag. Write &lt; in text.');
    if (value.startsWith('<!--')) tokens.push({ kind: 'comment', value });
    else if (value.startsWith('<![CDATA[')) tokens.push({ kind: 'text', value });
    else if (value.startsWith('<?') || value.startsWith('<!')) tokens.push({ kind: 'decl', value });
    else if (value.startsWith('</'))
      tokens.push({ kind: 'close', value, name: value.slice(2, -1).trim() });
    else if (value.startsWith('<')) {
      const match = value.match(/^<([^\s/>]+)([\s\S]*?)(\/?)>$/);
      if (!match) throw new Error(`Malformed tag: ${value.slice(0, 60)}`);
      const attrs = match[2]!.trim();
      if (attrs && !/^(?:[^\s=]+\s*=\s*(?:"[^"]*"|'[^']*')\s*)*$/.test(attrs))
        throw new Error(`Attributes in <${match[1]}> must be name="value".`);
      tokens.push({ kind: match[3] ? 'empty' : 'open', value, name: match[1] });
    } else if (value.trim()) {
      if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);)/i.test(value))
        throw new Error(`Escape & as &amp; in text: “${value.trim().slice(0, 40)}”.`);
      tokens.push({ kind: 'text', value: value.trim() });
    }
  }
  const stack: string[] = [];
  let roots = 0;
  for (const token of tokens) {
    if (token.kind === 'open') {
      if (!stack.length) roots += 1;
      stack.push(token.name!);
    } else if (token.kind === 'empty' && !stack.length) roots += 1;
    else if (token.kind === 'close') {
      const open = stack.pop();
      if (open !== token.name)
        throw new Error(
          open ? `</${token.name}> closes <${open}>.` : `</${token.name}> has no opening tag.`,
        );
    } else if (token.kind === 'text' && !stack.length)
      throw new Error('Text appears outside the root element.');
  }
  if (stack.length) throw new Error(`<${stack.at(-1)}> is never closed.`);
  if (roots !== 1)
    throw new Error(roots ? 'XML must have exactly one root element.' : 'No element found.');
  return tokens;
}

function formatXml(text: string): string {
  const tokens = xmlTokens(text);
  const out: string[] = [];
  let depth = 0;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    const after = tokens[index + 2];
    // Keep <a>text</a> on one line.
    if (token.kind === 'open' && next?.kind === 'text' && after?.kind === 'close') {
      out.push(`${'  '.repeat(depth)}${token.value}${next.value}${after.value}`);
      index += 2;
      continue;
    }
    if (token.kind === 'close') depth -= 1;
    out.push(`${'  '.repeat(Math.max(0, depth))}${token.value}`);
    if (token.kind === 'open') depth += 1;
  }
  return out.join('\n');
}

const sqlClauses =
  /\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|UNION(?: ALL)?|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM|(?:LEFT |RIGHT |INNER |FULL |CROSS )?(?:OUTER )?JOIN|ON|RETURNING|WITH)\b/gi;
const sqlWords =
  /\b(select|from|where|and|or|not|in|is|null|as|by|group|order|having|limit|offset|union|all|insert|into|values|update|set|delete|join|left|right|inner|outer|full|cross|on|distinct|case|when|then|else|end|asc|desc|like|between|exists|count|sum|avg|min|max|returning|with|create|table|primary|key|default)\b/gi;

function sqlSegments(sql: string): Array<{ code: boolean; text: string }> {
  const parts: Array<{ code: boolean; text: string }> = [];
  for (const [text] of sql.matchAll(
    /'(?:[^']|'')*'|"(?:[^"]|"")*"|--[^\n]*|\/\*[\s\S]*?\*\/|[^'"\-/]+|[-/]/g,
  )) {
    // Comments become a space; neighbouring code pieces are joined into one.
    const code = !/^['"]/.test(text);
    const piece = /^--|^\/\*/.test(text) ? ' ' : text;
    const last = parts.at(-1);
    if (code && last?.code) last.text += piece;
    else parts.push({ code, text: piece });
  }
  return parts;
}

function minifySql(sql: string): string {
  return sqlSegments(sql)
    .map((part) =>
      part.code ? part.text.replace(/\s+/g, ' ').replace(/\s*([(),;=<>+*])\s*/g, '$1') : part.text,
    )
    .join('')
    .trim();
}

function formatSql(sql: string): string {
  return sqlSegments(minifySql(sql))
    .map((part) =>
      part.code
        ? part.text
            .replace(sqlWords, (word) => word.toUpperCase())
            .replace(/,(?=\S)/g, ', ')
            .replace(/\s*([=<>]+)\s*/g, ' $1 ')
            .replace(sqlClauses, '\n$1')
            .replace(/\s+\b(AND|OR)\b\s+/g, '\n  $1 ')
            .replace(/;\s*/g, ';\n\n')
        : part.text,
    )
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+/, '')
    .replace(
      /\n(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|SET|VALUES|RETURNING)\s+/g,
      '\n$1\n  ',
    )
    .replace(/^(SELECT|WITH)\s+/, '$1\n  ')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

function formatCss(css: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (comment) => comment.replace(/\n/g, ' '));
  let depth = 0;
  let out = '';
  let quote: string | null = null;
  for (const char of clean.replace(/\s+/g, ' ')) {
    if (quote) {
      out += char;
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
      out += char;
    } else if (char === '{') {
      depth += 1;
      out = `${out.trimEnd()} {\n${'  '.repeat(depth)}`;
    } else if (char === '}') {
      depth = Math.max(0, depth - 1);
      out = `${out.trimEnd()}\n${'  '.repeat(depth)}}\n${depth ? '' : '\n'}${'  '.repeat(depth)}`;
    } else if (char === ';') out = `${out.trimEnd()};\n${'  '.repeat(depth)}`;
    else if (char === ' ' && /[\s{;]$/.test(out)) continue;
    else out += char;
  }
  return out
    .split('\n')
    .map((line) => (/\{\s*$/.test(line) ? line : line.replace(/:\s*/, ': ')))
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function parseVersion(text: string): [number, number, number, string] {
  const match = text.trim().match(/^v?(\d+)\.(\d+)\.(\d+)(?:-([\w.-]+))?(?:\+[\w.-]+)?$/);
  if (!match)
    throw new Error(`${text.trim() || 'The version'} is not a semantic version such as 1.4.2.`);
  return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] ?? ''];
}

function compareVersions(a: string, b: string): number {
  const x = parseVersion(a);
  const y = parseVersion(b);
  for (let index = 0; index < 3; index += 1)
    if (x[index] !== y[index]) return x[index]! < y[index]! ? -1 : 1;
  if (x[3] === y[3]) return 0;
  if (!x[3]) return 1;
  if (!y[3]) return -1;
  const left = x[3].split('.');
  const right = y[3].split('.');
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const p = left[index];
    const q = right[index];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    if (p === q) continue;
    const numeric = /^\d+$/.test(p) && /^\d+$/.test(q);
    return numeric ? (Number(p) < Number(q) ? -1 : 1) : p < q ? -1 : 1;
  }
  return 0;
}

function satisfies(version: string, range: string): boolean {
  return range.split('||').some((part) =>
    part
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .every((rule) => {
        const match = rule.match(
          /^(\^|~|>=|<=|>|<|=)?v?(\d+|x|\*)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?(-[\w.-]+)?$/i,
        );
        if (!match) throw new Error(`“${rule}” is not a supported range.`);
        const [, op = '', majorText, minorText, patchText, pre = ''] = match;
        const wild = (value?: string) => value === undefined || /^[x*]$/i.test(value);
        const major = Number(majorText);
        if (wild(majorText)) return true;
        if (wild(minorText) || wild(patchText)) {
          const [vMajor, vMinor] = parseVersion(version);
          return vMajor === major && (wild(minorText) || vMinor === Number(minorText));
        }
        const base = `${major}.${minorText}.${patchText}${pre}`;
        const cmp = compareVersions(version, base);
        const [, minor] = parseVersion(base);
        if (op === '^') {
          const upper =
            major > 0
              ? `${major + 1}.0.0`
              : minor > 0
                ? `0.${minor + 1}.0`
                : `0.0.${Number(patchText) + 1}`;
          return cmp >= 0 && compareVersions(version, upper) < 0;
        }
        if (op === '~') return cmp >= 0 && compareVersions(version, `${major}.${minor + 1}.0`) < 0;
        return op === '>='
          ? cmp >= 0
          : op === '<='
            ? cmp <= 0
            : op === '>'
              ? cmp > 0
              : op === '<'
                ? cmp < 0
                : cmp === 0;
      }),
  );
}

function ipv4(text: string): number {
  const parts = text.trim().split('.');
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255))
    throw new Error(`${text.trim() || 'The address'} is not an IPv4 address.`);
  return parts.reduce((sum, part) => sum * 256 + Number(part), 0);
}
const dotted = (value: number) =>
  [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) % 256).join('.');

function rangeToCidrs(start: number, end: number): string[] {
  if (end < start) throw new Error('The last address must not come before the first.');
  const out: string[] = [];
  let current = start;
  while (current <= end) {
    let size = 32;
    while (size > 0) {
      const block = 2 ** (32 - (size - 1));
      if (current % block !== 0 || current + block - 1 > end) break;
      size -= 1;
    }
    out.push(`${dotted(current)}/${size}`);
    current += 2 ** (32 - size);
  }
  return out;
}

function expandIpv6(text: string): number[] {
  let address = text
    .trim()
    .toLowerCase()
    .replace(/^\[|\]$/g, '');
  const v4 = address.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const value = ipv4(v4[1]!);
    address = address.replace(
      v4[1]!,
      `${(value >>> 16).toString(16)}:${(value & 0xffff).toString(16)}`,
    );
  }
  const halves = address.split('::');
  if (halves.length > 2) throw new Error(':: can appear only once.');
  const head = halves[0] ? halves[0].split(':') : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
  const fill = halves.length === 2 ? 8 - head.length - tail.length : 0;
  const groups = [...head, ...Array(Math.max(0, fill)).fill('0'), ...tail];
  if (groups.length !== 8 || groups.some((group) => !/^[\da-f]{1,4}$/.test(group)))
    throw new Error('Enter an IPv6 address such as 2001:db8::1/64.');
  return groups.map((group) => Number.parseInt(group, 16));
}

function compressIpv6(groups: number[]): string {
  const hex = groups.map((group) => group.toString(16));
  let best: [number, number] = [-1, 0];
  for (let index = 0; index < 8;) {
    if (groups[index] !== 0) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < 8 && groups[end] === 0) end += 1;
    if (end - index > best[1] && end - index > 1) best = [index, end - index];
    index = end;
  }
  if (best[0] < 0) return hex.join(':');
  return `${hex.slice(0, best[0]).join(':')}::${hex.slice(best[0] + best[1]).join(':')}`;
}

const gitCommands: Array<[string, string]> = [
  ['Undo the last commit, keep the changes', 'git reset --soft HEAD~1'],
  ['Discard changes to one file', 'git restore <file>'],
  ['Unstage a file', 'git restore --staged <file>'],
  ['Change the last commit message', 'git commit --amend -m "New message"'],
  ['Create and switch to a branch', 'git switch -c <branch>'],
  ['Delete a local branch', 'git branch -d <branch>'],
  ['Delete a remote branch', 'git push origin --delete <branch>'],
  ['Rename the current branch', 'git branch -m <new-name>'],
  ['See the commit history as a graph', 'git log --oneline --graph --decorate --all'],
  ['Stash work in progress', 'git stash push -m "message"'],
  ['Bring back stashed work', 'git stash pop'],
  ['Pull and rebase instead of merge', 'git pull --rebase'],
  ['Squash the last N commits', 'git rebase -i HEAD~N'],
  ['Copy one commit to this branch', 'git cherry-pick <commit>'],
  ['Undo a pushed commit safely', 'git revert <commit>'],
  ['Find who changed a line', 'git blame -L <start>,<end> <file>'],
  ['Show what changed in a commit', 'git show <commit>'],
  ['Compare two branches', 'git diff <branch-a>...<branch-b>'],
  ['Tag a release', 'git tag -a v1.0.0 -m "Release 1.0.0" && git push origin v1.0.0'],
  ['Recover a deleted commit', 'git reflog  then  git switch -c rescue <commit>'],
  ['Remove untracked files (preview first)', 'git clean -n  then  git clean -fd'],
  [
    'Set your name and email',
    'git config --global user.name "Name" && git config --global user.email "you@example.com"',
  ],
  ['Change the remote URL', 'git remote set-url origin <url>'],
  [
    'Find the commit that broke something',
    'git bisect start  then  git bisect bad / git bisect good <commit>',
  ],
];

export function runBatchTwoTool(
  id: string,
  text: string,
  values: Record<string, string>,
): string | undefined {
  switch (id) {
    case 'social-character-counter':
      return socialCount(text);
    case 'thread-splitter':
      return splitThread(text, Number(values.limit ?? '280'), values.numbering !== 'off');
    case 'hashtag-formatter':
      return hashtags(text);
    case 'line-break-formatter':
      return keepBlankLines(text);
    case 'caption-formatter': {
      const tags = [...new Set(text.match(/#[\p{L}\p{N}_]+/gu) ?? [])];
      const body = keepBlankLines(text.replace(/#[\p{L}\p{N}_]+/gu, '').replace(/[ \t]{2,}/g, ' '));
      return tags.length ? `${body}\n\u2800\n\u2800\n${tags.join(' ')}` : body;
    }
    case 'html-to-markdown':
      return htmlToMarkdown(text);
    case 'markdown-formatter':
      return formatMarkdown(text);
    case 'repeated-phrase-finder':
      return repeatedPhrases(text);
    case 'fancy-text-generator':
      return fancyText(text);
    case 'csv-split-column': {
      const rows = csvRows(text);
      const index = column(rows, values, 'column', 'Column');
      const separator = values.separator || ' ';
      const pieces = rows.map((row) => (row[index] ?? '').split(separator));
      const width = Math.max(...pieces.slice(1).map((parts) => parts.length), 1);
      return toCsv(
        rows.map((row, r) => [
          ...row.slice(0, index),
          ...(r === 0
            ? Array.from({ length: width }, (_, n) => `${row[index]} ${n + 1}`)
            : Array.from({ length: width }, (_, n) => (pieces[r]![n] ?? '').trim())),
          ...row.slice(index + 1),
        ]),
      );
    }
    case 'csv-merge-columns': {
      const rows = csvRows(text);
      const first = column(rows, values, 'first', 'First column');
      const second = column(rows, values, 'second', 'Second column');
      if (first === second) throw new Error('Choose two different columns.');
      const separator = values.separator ?? ' ';
      return toCsv(
        rows.map((row, r) => {
          const merged =
            r === 0
              ? `${row[first]} ${row[second]}`
              : [row[first], row[second]].filter((v) => v?.trim()).join(separator);
          return [...row.filter((_, index) => index !== first && index !== second), merged];
        }),
      );
    }
    case 'csv-cleaner': {
      const rows = csvRows(text).map((row) => row.map((cell) => cell.replace(/\s+/g, ' ').trim()));
      if (!rows.length) throw new Error('Paste CSV with a header row.');
      const width = Math.max(...rows.map((row) => row.length));
      const header = rows[0]!.map((name, index) =>
        values.headers === 'snake'
          ? name
              .toLowerCase()
              .replace(/[^\p{L}\p{N}]+/gu, '_')
              .replace(/^_|_$/g, '') || `column_${index + 1}`
          : name || `Column ${index + 1}`,
      );
      const seen = new Set<string>();
      let duplicates = 0;
      const body = rows.slice(1).filter((row) => {
        const key = JSON.stringify(row);
        if (values.dedupe !== 'no' && seen.has(key)) {
          duplicates += 1;
          return false;
        }
        seen.add(key);
        return true;
      });
      const padded = [header, ...body].map((row) =>
        Array.from({ length: width }, (_, index) => row[index] ?? ''),
      );
      return `${toCsv(padded)}\n\n# ${padded.length - 1} rows kept; empty rows and ${duplicates} duplicate rows removed.`;
    }
    case 'json-schema':
      return JSON.stringify(
        { $schema: 'https://json-schema.org/draft/2020-12/schema', ...schemaOf(json(text)) },
        null,
        2,
      );
    case 'mock-data-generator':
    case 'mock-json':
      return JSON.stringify(mockRows(num(values, 'rows', 'Rows', 10)), null, 2);
    case 'mock-csv': {
      const rows = mockRows(num(values, 'rows', 'Rows', 10));
      return toCsv([Object.keys(rows[0]!), ...rows.map((row) => Object.values(row).map(String))]);
    }
    case 'random-name': {
      const count = num(values, 'count', 'How many', 10);
      if (!Number.isInteger(count) || count < 1 || count > 200)
        throw new Error('Make 1 to 200 names.');
      return Array.from({ length: count }, () => `${pick(firstNames)} ${pick(lastNames)}`).join(
        '\n',
      );
    }
    case 'yaml-to-json':
    case 'yaml-json':
      return JSON.stringify(yaml(text), null, 2);
    case 'json-to-yaml':
      return toYaml(json(text), { lineWidth: 0 });
    case 'yaml-formatter':
      yaml(text);
      return toYaml(parseYaml(text, { maxAliasCount: 100, merge: true }), { lineWidth: 0 });
    case 'xml-formatter':
      return formatXml(text);
    case 'xml-validator': {
      const tokens = xmlTokens(text);
      const elements = tokens.filter((token) => token.kind === 'open' || token.kind === 'empty');
      return [
        'Result: Well-formed XML',
        `Root element: ${elements[0]?.name}`,
        `Elements: ${elements.length}`,
        `Unique tags: ${new Set(elements.map((token) => token.name)).size}`,
        `Comments: ${tokens.filter((token) => token.kind === 'comment').length}`,
      ].join('\n');
    }
    case 'sql-formatter':
      return formatSql(text);
    case 'sql-minifier':
      return minifySql(text);
    case 'css-formatter':
      return formatCss(text);
    case 'curl-converter': {
      const request = parseCurl(text);
      const target = values.target ?? 'fetch';
      return target === 'python'
        ? toPython(request)
        : target === 'axios'
          ? toAxios(request)
          : target === 'httpie'
            ? toHttpie(request)
            : toFetch(request);
    }
    case 'fetch-generator':
      return toFetch(parseCurl(text));
    case 'axios-generator':
      return toAxios(parseCurl(text));
    case 'httpie-generator':
      return toHttpie(parseCurl(text));
    case 'curl-generator': {
      const url = (values.url ?? text).trim();
      try {
        new URL(url);
      } catch {
        throw new Error('Enter a full URL such as https://api.example.com/items.');
      }
      return toCurl({
        method: (values.method || 'GET').toUpperCase(),
        url,
        headers: lines(values.headers ?? '')
          .map((line) => line.split(/:(.*)/s))
          .filter(([name, value]) => name?.trim() && value !== undefined)
          .map(([name, value]) => [name!.trim(), value!.trim()]),
        body: values.body || undefined,
      });
    }
    case 'git-commands': {
      const query = text.trim().toLowerCase();
      const words = query.split(/\s+/).filter(Boolean);
      const found = gitCommands.filter(([task, command]) =>
        words.every((word) => `${task} ${command}`.toLowerCase().includes(word)),
      );
      return (
        found.map(([task, command]) => `${task}: ${command}`).join('\n') ||
        'No matching command. Try words like undo, branch, stash or tag.'
      );
    }
    case 'conventional-commit': {
      const description = (values.description ?? '').trim();
      if (!description) throw new Error('Write a short description of the change.');
      const scope = (values.scope ?? '').trim();
      const breaking = values.breaking === 'yes';
      const body = (values.body ?? '').trim();
      return [
        `${values.type || 'feat'}${scope ? `(${scope})` : ''}${breaking ? '!' : ''}: ${description.charAt(0).toLowerCase()}${description.slice(1).replace(/\.$/, '')}`,
        ...(body ? ['', body] : []),
        ...(breaking
          ? ['', `BREAKING CHANGE: ${(values.breakingNote ?? '').trim() || description}`]
          : []),
      ].join('\n');
    }
    case 'semver-calculator': {
      const version = text.trim();
      const range = (values.range ?? '').trim();
      const other = (values.compare ?? '').trim();
      parseVersion(version);
      return [
        ...(range ? [`Satisfies ${range}: ${satisfies(version, range) ? 'Yes' : 'No'}`] : []),
        ...(other
          ? [
              `Compared with ${other}: ${['older', 'equal', 'newer'][compareVersions(version, other) + 1]}`,
            ]
          : []),
        `Caret range (^${version}): >=${version} <${parseVersion(version)[0] > 0 ? `${parseVersion(version)[0] + 1}.0.0` : `0.${parseVersion(version)[1] + 1}.0`}`,
        `Tilde range (~${version}): >=${version} <${parseVersion(version)[0]}.${parseVersion(version)[1] + 1}.0`,
      ].join('\n');
    }
    case 'regex-splitter':
    case 'regex-match-extractor': {
      let pattern: RegExp;
      try {
        pattern = new RegExp(
          values.pattern ?? '',
          `${(values.flags ?? '').replace(/[^imsu]/g, '')}g`,
        );
      } catch (error) {
        throw new Error(`The pattern is not valid: ${(error as Error).message}`, { cause: error });
      }
      if (!values.pattern) throw new Error('Enter a regular expression.');
      if (id === 'regex-splitter')
        return text
          .split(pattern)
          .filter((part) => part !== undefined)
          .join('\n');
      const matches = [...text.matchAll(pattern)].slice(0, 5000);
      return (
        matches
          .map((match) =>
            match.length > 1
              ? `${match[0]}  →  ${match
                  .slice(1)
                  .map((group, index) => `$${index + 1}=${group ?? ''}`)
                  .join('  ')}`
              : match[0],
          )
          .join('\n') || 'No matches.'
      );
    }
    case 'cidr-splitter': {
      const [address = '', prefixText = ''] = text.trim().split('/');
      const prefix = Number(prefixText);
      const into = num(values, 'prefix', 'New prefix');
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32)
        throw new Error('Use CIDR notation such as 10.0.0.0/16.');
      if (!Number.isInteger(into) || into <= prefix || into > 32)
        throw new Error(`The new prefix must be from /${prefix + 1} to /32.`);
      const count = 2 ** (into - prefix);
      if (count > 1024)
        throw new Error(
          `That makes ${count.toLocaleString('en')} subnets. Choose a prefix that makes 1,024 or fewer.`,
        );
      const size = 2 ** (32 - into);
      const network = Math.floor(ipv4(address) / 2 ** (32 - prefix)) * 2 ** (32 - prefix);
      return Array.from({ length: count }, (_, index) => {
        const start = network + index * size;
        return `${dotted(start)}/${into}  (${dotted(start)} – ${dotted(start + size - 1)})`;
      }).join('\n');
    }
    case 'ip-range-to-cidr': {
      const [first, last] = text.split(/\s*(?:-|–|to|\s)\s*/).filter(Boolean);
      if (!first || !last) throw new Error('Enter a range such as 192.168.1.10 - 192.168.1.60.');
      return rangeToCidrs(ipv4(first), ipv4(last)).join('\n');
    }
    case 'ipv6-calculator': {
      const [address = '', prefixText] = text.trim().split('/');
      const groups = expandIpv6(address);
      const prefix = prefixText === undefined ? 128 : Number(prefixText);
      if (!Number.isInteger(prefix) || prefix < 0 || prefix > 128)
        throw new Error('The prefix must be from 0 to 128.');
      const network = groups.map((group, index) => {
        const bits = Math.max(0, Math.min(16, prefix - index * 16));
        return group & (bits === 0 ? 0 : (0xffff << (16 - bits)) & 0xffff);
      });
      const last = network.map((group, index) => {
        const bits = Math.max(0, Math.min(16, prefix - index * 16));
        return group | (0xffff >> bits);
      });
      const full = (list: number[]) =>
        list.map((group) => group.toString(16).padStart(4, '0')).join(':');
      return [
        `Compressed: ${compressIpv6(groups)}`,
        `Expanded: ${full(groups)}`,
        `Prefix: /${prefix}`,
        `Network: ${compressIpv6(network)}/${prefix}`,
        `First address: ${compressIpv6(network)}`,
        `Last address: ${compressIpv6(last)}`,
        `Addresses: 2^${128 - prefix}${128 - prefix <= 52 ? ` (${(2 ** (128 - prefix)).toLocaleString('en')})` : ''}`,
        `Type: ${groups[0]! >> 8 === 0xff ? 'Multicast' : (groups[0]! & 0xffc0) === 0xfe80 ? 'Link-local' : (groups[0]! & 0xfe00) === 0xfc00 ? 'Unique local' : groups.every((group, index) => group === (index === 7 ? 1 : 0)) ? 'Loopback' : (groups[0]! & 0xe000) === 0x2000 ? 'Global unicast' : 'Other'}`,
      ].join('\n');
    }
    case 'viewport-calculator': {
      const width = num(values, 'width', 'Viewport width');
      const height = num(values, 'height', 'Viewport height', 900);
      if (width <= 0 || height <= 0) throw new Error('Viewport sizes must be above zero.');
      return text
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((item) => {
          const value = Number.parseFloat(item);
          if (!Number.isFinite(value)) return `${item}: not a number`;
          if (/vw$/i.test(item)) return `${item}: ${Number(((value * width) / 100).toFixed(2))}px`;
          if (/vh$/i.test(item)) return `${item}: ${Number(((value * height) / 100).toFixed(2))}px`;
          return `${value}px: ${Number(((value / width) * 100).toFixed(4))}vw, ${Number(((value / height) * 100).toFixed(4))}vh`;
        })
        .join('\n');
    }
    case 'grid-calculator': {
      const container = num(values, 'container', 'Container width');
      const columns = num(values, 'columns', 'Columns');
      const gutter = num(values, 'gutter', 'Gutter', 24);
      if (!Number.isInteger(columns) || columns < 1 || columns > 48)
        throw new Error('Use 1 to 48 columns.');
      const columnWidth = (container - gutter * (columns - 1)) / columns;
      if (columnWidth <= 0) throw new Error('The gutters are wider than the container.');
      return [
        `Column width: ${Number(columnWidth.toFixed(3))}px`,
        `Column width: ${Number(((columnWidth / container) * 100).toFixed(4))}%`,
        `Gutter: ${Number(((gutter / container) * 100).toFixed(4))}%`,
        `Span 2 columns: ${Number((columnWidth * 2 + gutter).toFixed(3))}px`,
        `Span half: ${Number((columnWidth * Math.floor(columns / 2) + gutter * (Math.floor(columns / 2) - 1)).toFixed(3))}px`,
        `CSS: grid-template-columns: repeat(${columns}, 1fr); gap: ${gutter}px;`,
      ].join('\n');
    }
    case 'svg-optimizer': {
      if (!/<svg[\s>]/i.test(text))
        throw new Error('Paste SVG code that contains an <svg> element.');
      const before = new TextEncoder().encode(text).length;
      const out = text
        .replace(/<\?xml[\s\S]*?\?>|<!DOCTYPE[\s\S]*?>|<!--[\s\S]*?-->/gi, '')
        .replace(/<metadata[\s\S]*?<\/metadata>|<title>\s*<\/title>|<desc>\s*<\/desc>/gi, '')
        .replace(/<(sodipodi|inkscape):[^>]*\/>|<(sodipodi|inkscape):[\s\S]*?<\/\2:[^>]*>/gi, '')
        .replace(
          /\s(?:xmlns:(?:sodipodi|inkscape|sketch|dc|cc|rdf)|(?:sodipodi|inkscape|sketch|data-name):[\w-]+|data-name)="[^"]*"/gi,
          '',
        )
        .replace(/(\d+\.\d{3})\d+/g, '$1')
        .replace(/>\s+</g, '><')
        .replace(/\s{2,}/g, ' ')
        .trim();
      const after = new TextEncoder().encode(out).length;
      return `${out}\n\n<!-- ${before.toLocaleString('en')} → ${after.toLocaleString('en')} bytes (${Math.round((1 - after / before) * 100)}% smaller) -->`;
    }
    case 'svg-inspector': {
      const root = text.match(/<svg\b([^>]*)>/i);
      if (!root) throw new Error('Paste SVG code that contains an <svg> element.');
      const attr = (name: string) => root[1]!.match(new RegExp(`\\s${name}="([^"]*)"`, 'i'))?.[1];
      const tags = [...text.matchAll(/<([a-zA-Z][\w:-]*)\b/g)].map((match) =>
        match[1]!.toLowerCase(),
      );
      const counts = [
        ...tags.reduce(
          (map, tag) => map.set(tag, (map.get(tag) ?? 0) + 1),
          new Map<string, number>(),
        ),
      ]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([tag, count]) => `${tag} ${count}`)
        .join(', ');
      return [
        `Width: ${attr('width') ?? 'not set'}`,
        `Height: ${attr('height') ?? 'not set'}`,
        `viewBox: ${attr('viewBox') ?? 'not set'}`,
        `Elements: ${tags.length}`,
        `Most used: ${counts}`,
        `Scripts: ${tags.includes('script') || /\son\w+=/i.test(text) ? 'Yes — do not use it as an image you did not make' : 'None'}`,
        `Embedded images: ${tags.filter((tag) => tag === 'image').length}`,
        `Size: ${new TextEncoder().encode(text).length.toLocaleString('en')} bytes`,
      ].join('\n');
    }
    default:
      return undefined;
  }
}
