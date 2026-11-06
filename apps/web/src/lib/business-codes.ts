import { code128, code39, drawingSVG, ean13, ean8, qrcode, upca } from '@bwip-js/generic';

export type CodeFields = Record<string, string>;

const clean = (value = '', multiline = false) => {
  if (
    value.length > 3000 ||
    [...value].some((char) => {
      const code = char.charCodeAt(0);
      return code === 127 || (code < 32 && !(multiline && [9, 10, 13].includes(code)));
    })
  )
    throw new Error('Use plain text without control characters, up to 3,000 characters per field.');
  return value;
};
const required = (value: string, label: string) => {
  if (!value.trim()) throw new Error(`${label} is required.`);
  return value;
};
function url(value: string) {
  const parsed = new URL(required(value, 'Website URL'));
  if (!['https:', 'http:'].includes(parsed.protocol) || parsed.username || parsed.password)
    throw new Error('Use an HTTP or HTTPS URL without embedded credentials.');
  return parsed.href;
}
const cardEscape = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/[,;]/g, '\\$&');
function foldCard(line: string) {
  const lines = [''];
  for (const char of line) {
    if (new TextEncoder().encode(lines.at(-1)! + char).length > 75) lines.push(' ');
    lines[lines.length - 1] += char;
  }
  return lines.join('\r\n');
}

export function codeContent(mode: string, fields: CodeFields): string {
  const f = Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [
      key,
      clean(value, key === 'text' || key === 'body'),
    ]),
  );
  let content: string;
  switch (mode) {
    case 'url':
      content = url(f.url ?? '');
      break;
    case 'text':
      content = required(f.text ?? '', 'Text');
      break;
    case 'wifi': {
      if (!['WPA', 'WEP', 'nopass'].includes(f.security ?? ''))
        throw new Error('Choose a Wi-Fi security type.');
      const escape = (value: string) => value.replace(/[\\;,:"']/g, '\\$&');
      content = `WIFI:T:${f.security};S:${escape(required(f.ssid ?? '', 'Network name'))};P:${f.security === 'nopass' ? '' : escape(f.password ?? '')};H:${f.hidden === 'true'};;`;
      break;
    }
    case 'email': {
      const address = required(f.email ?? '', 'Email');
      if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(address))
        throw new Error('Enter a valid email address.');
      content = `mailto:${address}?subject=${encodeURIComponent(f.subject ?? '')}&body=${encodeURIComponent(f.body ?? '')}`;
      break;
    }
    case 'phone':
    case 'sms': {
      const phone = required(f.phone ?? '', 'Phone');
      if (!/^\+?[\d ()-]{3,40}$/.test(phone))
        throw new Error('Use a phone number containing digits, spaces, parentheses or hyphens.');
      content = mode === 'phone' ? `tel:${phone}` : `SMSTO:${phone}:${f.body ?? ''}`;
      break;
    }
    case 'contact': {
      if (!(f.first ?? '').trim() && !(f.last ?? '').trim())
        throw new Error('A first or last name is required.');
      if (f.website) url(f.website);
      const lines = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `N:${cardEscape(f.last ?? '')};${cardEscape(f.first ?? '')};;;`,
        `FN:${cardEscape([f.first, f.last].filter(Boolean).join(' '))}`,
      ];
      for (const [key, name] of [
        ['organization', 'ORG'],
        ['title', 'TITLE'],
        ['phone', 'TEL'],
        ['email', 'EMAIL'],
        ['website', 'URL'],
      ] as const)
        if (f[key]) lines.push(`${name}:${cardEscape(f[key]!)}`);
      content = [...lines, 'END:VCARD'].map(foldCard).join('\r\n');
      break;
    }
    case 'location': {
      const lat = required(f.latitude ?? '', 'Latitude');
      const lon = required(f.longitude ?? '', 'Longitude');
      if (
        ![lat, lon].every((n) => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(n)) ||
        Math.abs(Number(lat)) > 90 ||
        Math.abs(Number(lon)) > 180
      )
        throw new Error('Latitude must be −90 to 90; longitude must be −180 to 180.');
      content = `geo:${Number(lat)},${Number(lon)}`;
      break;
    }
    default:
      throw new Error('Choose a supported QR content type.');
  }
  if (new TextEncoder().encode(content).length > 1800)
    throw new Error(
      'Encoded content exceeds the 1,800-byte limit. Shorten it or use a lower error-correction level.',
    );
  return content;
}

export function renderBusinessCode(id: string, values: CodeFields) {
  if (!['qr-code-generator', 'vcard-qr', 'barcode-generator'].includes(id))
    throw new Error('Unknown code tool.');
  const fields: unknown = JSON.parse(values.fields ?? '{}');
  if (
    !fields ||
    typeof fields !== 'object' ||
    Array.isArray(fields) ||
    Object.keys(fields).length > 20 ||
    Object.values(fields).some((v) => typeof v !== 'string')
  )
    throw new Error('Invalid code fields.');
  const foreground = values.foreground ?? '#111111';
  const background = values.background ?? '#ffffff';
  if (![foreground, background].every((c) => /^#[a-f\d]{6}$/i.test(c)))
    throw new Error('Use six-digit hex colors.');
  const luminance = (hex: string) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
    return c[0]! * 0.2126 + c[1]! * 0.7152 + c[2]! * 0.0722;
  };
  if ((luminance(background) + 0.05) / (luminance(foreground) + 0.05) < 4.5)
    throw new Error(
      'Choose dark bars or modules on a light background, with at least 4.5:1 contrast.',
    );
  const integer = (key: string, fallback: number, min: number, max: number) => {
    const n = Number(values[key] ?? fallback);
    if (!Number.isInteger(n) || n < min || n > max)
      throw new Error(`${key} must be a whole number from ${min} to ${max}.`);
    return n;
  };
  const barcode = id === 'barcode-generator';
  const content = barcode
    ? required(clean((fields as CodeFields).value ?? ''), 'Value')
    : codeContent(values.mode ?? (id === 'vcard-qr' ? 'contact' : 'url'), fields as CodeFields);
  const format = values.format ?? 'code128';
  const encoders = { code128, code39, ean13, ean8, upca };
  if (barcode && !Object.hasOwn(encoders, format))
    throw new Error('Choose a supported barcode format.');
  if (barcode) {
    if (content.length > 80) throw new Error('Barcodes accept up to 80 characters.');
    if (format === 'code128' && !/^[\x20-\x7e]+$/.test(content))
      throw new Error('Code 128 accepts printable ASCII text.');
    if (format === 'code39' && !/^[A-Z0-9 .$/+%-]+$/.test(content))
      throw new Error('Code 39 accepts uppercase A–Z, digits, spaces and . $ / + % - .');
    const lengths: Record<string, number> = { ean13: 13, ean8: 8, upca: 12 };
    if (lengths[format] && !new RegExp(`^\\d{${lengths[format]}}$`).test(content))
      throw new Error(`Enter exactly ${lengths[format]} digits including the check digit.`);
  }
  const ecc = values.ecc ?? 'M';
  if (!['L', 'M', 'Q', 'H'].includes(ecc)) throw new Error('Choose error correction L, M, Q or H.');
  const scale = integer('scale', 3, 1, 6);
  const quiet = integer('quiet', 4, 4, 16);
  const encoder = barcode ? encoders[format as keyof typeof encoders] : qrcode;
  const svg = encoder(
    {
      bcid: barcode ? format : 'qrcode',
      text: content,
      scale,
      barcolor: foreground.slice(1),
      backgroundcolor: background.slice(1),
      // BWIPP QR modules are two points wide before the drawing scale.
      paddingwidth: barcode ? 12 : quiet * 2,
      paddingheight: barcode ? 12 : quiet * 2,
      ...(barcode
        ? {
            height: (integer('height', 100, 40, 240) * 25.4) / 72 / scale,
            includetext: values.showtext !== 'false',
          }
        : { eclevel: ecc, dotty: values.dots === 'true' }),
    },
    drawingSVG(),
  );
  const match = /viewBox="0 0 (\d+) (\d+)"/.exec(svg);
  if (!match || svg.length > 4_000_000) throw new Error('The generated code is too large.');
  return {
    svg,
    content,
    width: Number(match[1]),
    height: Number(match[2]),
    bytes: new TextEncoder().encode(content).length,
  };
}
