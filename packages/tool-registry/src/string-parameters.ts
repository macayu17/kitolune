import type { ToolDefinition } from './schema';
import { unitConverters } from './unit-converters';

type Parameters = NonNullable<ToolDefinition['parameters']>;
const keys = ['text', 'extra', 'second'] as const;
function fields(kind: Parameters[number]['kind'], ...labels: string[]): Parameters {
  return labels.map((label, index) => ({ key: keys[index]!, label, kind }));
}

const delimiters = [
  { value: 'comma', label: 'Comma (,)' },
  { value: 'tab', label: 'Tab' },
  { value: 'semicolon', label: 'Semicolon (;)' },
  { value: 'pipe', label: 'Pipe (|)' },
];

export const stringParameters: Record<string, Parameters> = {
  'csv-analyzer': fields('textarea', 'CSV input'),
  'csv-missing': fields('textarea', 'CSV input'),
  'csv-column-picker': [
    { key: 'text', label: 'CSV input', kind: 'textarea' },
    { key: 'columns', label: 'Column numbers, such as 3, 1', kind: 'text' },
  ],
  'csv-merge': [
    { key: 'text', label: 'First CSV', kind: 'textarea' },
    { key: 'second', label: 'Second CSV', kind: 'textarea' },
  ],
  'csv-delimiter-converter': [
    { key: 'text', label: 'Table input', kind: 'textarea' },
    { key: 'from', label: 'Input delimiter', kind: 'select', options: delimiters },
    {
      key: 'to',
      label: 'Output delimiter',
      kind: 'select',
      options: delimiters,
      defaultValue: 'tab',
    },
  ],
  'prime-checker': fields('number', 'Integer'),
  'gcd-lcm': fields('number', 'First integer', 'Second integer'),
  'factorial-calculator': fields('number', 'Integer n'),
  'exponent-calculator': [
    ...fields('number', 'Base or radicand', 'Exponent or root degree'),
    {
      key: 'operation',
      label: 'Operation',
      kind: 'select',
      defaultValue: 'power',
      options: [
        { value: 'power', label: 'Power' },
        { value: 'root', label: 'Nth root' },
      ],
    },
  ],
  'logarithm-calculator': [
    { key: 'text', label: 'Number', kind: 'number' },
    { key: 'extra', label: 'Base (e or a number)', kind: 'text', defaultValue: 'e' },
  ],
  'modulo-calculator': fields('number', 'Dividend', 'Positive modulus'),
  'quadratic-solver': fields('number', 'Coefficient a', 'Coefficient b', 'Coefficient c'),
  'fraction-calculator': [
    ...fields('text', 'First fraction', 'Second fraction'),
    {
      key: 'operation',
      label: 'Operation',
      kind: 'select',
      defaultValue: '+',
      options: [
        { value: '+', label: 'Add' },
        { value: '-', label: 'Subtract' },
        { value: '*', label: 'Multiply' },
        { value: '/', label: 'Divide' },
      ],
    },
  ],
  'weighted-average': fields('textarea', 'Values', 'Weights'),
  'proportion-calculator': fields('number', 'a (a:b = c:x)', 'b', 'c'),
  'unit-price': [
    { key: 'pricea', label: 'Pack A price', kind: 'number' },
    { key: 'quantitya', label: 'Pack A quantity', kind: 'number' },
    { key: 'priceb', label: 'Pack B price', kind: 'number' },
    { key: 'quantityb', label: 'Pack B quantity', kind: 'number' },
  ],
  'resolution-calculator': [
    ...fields('number', 'Width (pixels)', 'Height (pixels)'),
    { key: 'diagonal', label: 'Diagonal (inches, optional)', kind: 'number' },
  ],
  'duration-calculator': fields('textarea', 'Durations (one per line or separated by +)'),
  'working-days': [
    ...fields('date', 'Start date', 'End date'),
    { key: 'holidays', label: 'Holidays (YYYY-MM-DD, one per line)', kind: 'textarea' },
  ],
  'add-days': [
    { key: 'text', label: 'Start date', kind: 'date' },
    { key: 'extra', label: 'Days to add (negative to subtract)', kind: 'number' },
  ],
  'percentage-calculator': fields('number', 'Percentage', 'Value'),
  'percentage-change': fields('number', 'Original value', 'New value'),
  'ratio-calculator': fields('number', 'First number', 'Second number'),
  'tip-calculator': fields('number', 'Bill total', 'Tip (%)'),
  'discount-calculator': fields('number', 'Original price', 'Discount (%)'),
  ...Object.fromEntries(
    Object.entries(unitConverters).map(([id, converter]) => [
      id,
      [
        { key: 'text', label: 'Value', kind: 'number' },
        ...(['from', 'to'] as const).map((key) => ({
          key,
          label: key === 'from' ? 'From' : 'To',
          kind: 'select',
          defaultValue: converter[key],
          options: converter.units.map(({ value, label }) => ({ value, label })),
        })),
      ] as Parameters,
    ]),
  ),
  'unit-converter': [
    {
      key: 'quantity',
      label: 'Measurement',
      kind: 'select',
      defaultValue: 'length-converter',
      options: Object.entries(unitConverters).map(([value, converter]) => ({
        value,
        label: converter.title,
      })),
    },
    { key: 'text', label: 'Value', kind: 'number' },
  ],
  'date-difference': fields('date', 'Start date', 'End date'),
  'age-calculator': fields('date', 'Birth date'),
  'bmi-calculator': fields('number', 'Weight (kg)', 'Height (m)'),
  'simple-interest': [
    ...fields('number', 'Principal', 'Annual interest (%)', 'Time'),
    {
      key: 'timeunit',
      label: 'Time unit',
      kind: 'select',
      defaultValue: 'years',
      options: [
        { value: 'years', label: 'Years' },
        { value: 'months', label: 'Months' },
        { value: 'days', label: 'Days (365-day year)' },
      ],
    },
  ],
  'loan-calculator': fields('number', 'Principal', 'Annual interest (%)', 'Years'),
  'random-number-generator': fields('number', 'Minimum', 'Maximum'),
  'aspect-ratio': fields('number', 'Width', 'Height'),
  'dpi-calculator': fields('number', 'Pixels', 'Inches'),
  'time-calculator': fields('number', 'First duration (minutes)', 'Second duration (minutes)'),
  'find-replace': fields('textarea', 'Input', 'Find', 'Replace with'),
  'regex-tester': [
    { key: 'text', label: 'Input', kind: 'textarea' },
    { key: 'extra', label: 'Pattern', kind: 'text' },
  ],
  'text-compare': [
    { key: 'text', label: 'First text', kind: 'textarea' },
    { key: 'second', label: 'Second text', kind: 'textarea' },
  ],
  'diff-checker': [
    { key: 'text', label: 'First text', kind: 'textarea' },
    { key: 'second', label: 'Second text', kind: 'textarea' },
  ],
  'json-diff': [
    { key: 'text', label: 'First JSON', kind: 'textarea' },
    { key: 'second', label: 'Second JSON', kind: 'textarea' },
  ],
  'gradient-generator': [
    { key: 'text', label: 'First color (hex)', kind: 'text', defaultValue: '#324378' },
    { key: 'extra', label: 'Second color (hex)', kind: 'text', defaultValue: '#1f6b4e' },
  ],
  'contrast-checker': [
    { key: 'text', label: 'Text color (hex)', kind: 'text', defaultValue: '#1f2937' },
    { key: 'extra', label: 'Background color (hex)', kind: 'text', defaultValue: '#ffffff' },
  ],
  'palette-generator': [
    { key: 'text', label: 'Base color (hex)', kind: 'text', defaultValue: '#324378' },
  ],
  'color-picker': [{ key: 'text', label: 'Color (hex)', kind: 'text', defaultValue: '#324378' }],
  'box-shadow-generator': [
    { key: 'x', label: 'Horizontal offset (px)', kind: 'number', defaultValue: '0' },
    { key: 'y', label: 'Vertical offset (px)', kind: 'number', defaultValue: '8' },
    { key: 'blur', label: 'Blur (px)', kind: 'number', defaultValue: '24' },
    { key: 'spread', label: 'Spread (px)', kind: 'number', defaultValue: '0' },
    { key: 'opacity', label: 'Shadow opacity (%)', kind: 'number', defaultValue: '18' },
  ],
  'border-radius-generator': [
    { key: 'text', label: 'Radius (px)', kind: 'number', defaultValue: '16' },
  ],
  'type-scale': [
    { key: 'text', label: 'Base size (px)', kind: 'number', defaultValue: '16' },
    { key: 'extra', label: 'Ratio', kind: 'number', defaultValue: '1.25' },
  ],
  'clamp-generator': [
    { key: 'text', label: 'Smallest size (px)', kind: 'number', defaultValue: '16' },
    { key: 'extra', label: 'Largest size (px)', kind: 'number', defaultValue: '32' },
    { key: 'second', label: 'Smallest screen (px)', kind: 'number', defaultValue: '360' },
    { key: 'wide', label: 'Largest screen (px)', kind: 'number', defaultValue: '1280' },
  ],
  'spacing-calculator': [
    { key: 'text', label: 'Base unit (px)', kind: 'number', defaultValue: '8' },
  ],
  'uuid-generator': [],
  'ulid-generator': [],
  'nanoid-generator': [],
  'password-generator': [],
  'random-string': [],
  'dice-roller': [],
  'lorem-ipsum': [],
};
