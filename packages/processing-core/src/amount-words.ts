import { readFixedDecimal } from './business-math';

const small = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function words(value: bigint, british: boolean, indian: boolean): string {
  if (value < 20n) return small[Number(value)]!;
  if (value < 100n)
    return `${tens[Number(value / 10n)]}${value % 10n ? `-${small[Number(value % 10n)]}` : ''}`;
  const scales: Array<[bigint, string]> = indian
    ? [
        [10000000n, 'crore'],
        [100000n, 'lakh'],
        [1000n, 'thousand'],
        [100n, 'hundred'],
      ]
    : [
        [1000000000n, 'billion'],
        [1000000n, 'million'],
        [1000n, 'thousand'],
        [100n, 'hundred'],
      ];
  const [scale, name] = scales.find(([size]) => value >= size)!;
  const remainder = value % scale;
  return `${words(value / scale, british, indian)} ${name}${remainder ? `${british && remainder < 100n ? ' and ' : ' '}${words(remainder, british, indian)}` : ''}`;
}
const currencies: Record<string, [string, string, string, string, number]> = {
  USD: ['US dollar', 'US dollars', 'cent', 'cents', 2],
  EUR: ['euro', 'euros', 'cent', 'cents', 2],
  GBP: ['pound sterling', 'pounds sterling', 'penny', 'pence', 2],
  INR: ['rupee', 'rupees', 'paisa', 'paise', 2],
  AUD: ['Australian dollar', 'Australian dollars', 'cent', 'cents', 2],
  JPY: ['yen', 'yen', '', '', 0],
};
export function amountInWords(values: Record<string, string>): string {
  const text = (values.amount ?? '').trim();
  const mode = values.mode ?? 'cheque';
  if (
    !['words', 'cheque'].includes(mode) ||
    !['international', 'indian'].includes(values.numbering ?? 'international') ||
    !['yes', 'no'].includes(values.british ?? 'no')
  )
    throw new Error('Choose supported word, numbering and language options.');
  const british = values.british === 'yes';
  const indian = values.numbering === 'indian';
  if (mode === 'words') {
    const value = readFixedDecimal(text, 4, 'Number');
    const magnitude = value < 0n ? -value : value;
    const fraction = text.split('.')[1];
    return `${value < 0n ? 'Minus ' : ''}${words(magnitude / 10000n, british, indian)}${fraction ? ` point ${[...fraction].map((digit) => small[Number(digit)]).join(' ')}` : ''}`;
  }
  if (!Object.hasOwn(currencies, values.currency ?? 'USD'))
    throw new Error('Choose a supported currency.');
  const [one, many, minorOne, minorMany, places] = currencies[values.currency ?? 'USD']!;
  const value = readFixedDecimal(text, places, 'Amount');
  const magnitude = value < 0n ? -value : value;
  const scale = 10n ** BigInt(places);
  const whole = magnitude / scale;
  const fraction = magnitude % scale;
  return `${value < 0n ? 'Minus ' : ''}${words(whole, british, indian)} ${whole === 1n ? one : many}${places ? ` and ${fraction.toString().padStart(places, '0')}/${scale} (${words(fraction, british, indian)} ${fraction === 1n ? minorOne : minorMany})` : ''}`;
}
