const pdfGroups: Array<[string, RegExp]> = [
  [
    'Security & privacy',
    /encrypt|decrypt|password|redact|restrict|privacy|unlock|protect|remove-pdf-metadata/,
  ],
  ['Scan & workflow', /ocr|scan|deskew/],
  ['Repair & size', /compress|repair-pdf|edit-pdf-info|pdf-size/],
  ['Convert to PDF', /to-pdf$|invoice-pdf/],
  [
    'Export & inspect',
    /pdf-to-|extract-pdf-text|extract-text|word-count|metadata|page-size|font-inspector|outline|compare-pdf/,
  ],
  [
    'Edit & annotate',
    /watermark|page-number|header|bates|sign-pdf|margin|flatten|annotat|grayscale|edit-pdf-text|fill-pdf/,
  ],
  [
    'Page management',
    /merge|split|rotate|extract-pdf-pages|delete-pdf|reorder|reverse-pdf|duplicate-pdf|crop-pdf|resize-pdf|n-up|booklet|flip-pdf|insert-blank|remove-blank|alternate-mix|half|organizer|pdf-studio/,
  ],
];

const imageGroups: Array<[string, RegExp]> = [
  ['Inspect', /metadata|dimension|inspector|palette|extractor|alpha|exif/],
  ['Frames', /instagram|linkedin|youtube|open-graph|x-post|x-header|screenshot/],
  ['Convert & compress', /compress|optim|convert|jpg|png|webp|svg|gif|base64/],
  ['Resize & arrange', /resize|crop|rotate|flip|straighten|upscale|split|combine|contact|batch/],
  [
    'Adjust & effects',
    /blur|pixel|filter|adjust|gray|sharpen|background|watermark|round|border|shadow|photo-editor|redact/,
  ],
];

const textGroups: Array<[string, RegExp]> = [
  ['Measure', /count|reading-time/],
  ['Edit text', /case|sort|reverse|duplicate|replace|clean|whitespace|slug|unicode/],
  ['Extract & preview', /extract|markdown/],
];

const otherGroups: Record<string, Array<[string, RegExp]>> = {
  workflows: [
    ['Automation', /workflow/],
    ['Local AI', /local-pdf|local-document|local-text/],
  ],
  files: [
    ['Archives', /zip|archive/],
    [
      'Inspect & compare',
      /inspect|type|size|checksum|hex|metadata|compare|duplicate|folder|rename|data-uri/,
    ],
  ],
  developer: [
    ['JSON & data', /json|csv|yaml|xml|base64|url|html|css|jwt|hash|uuid|regex|diff/],
    ['Time & network', /timestamp|cron|http|mime|query/],
  ],
  data: [
    ['Tables', /csv|tsv|json/],
    ['Statistics', /statistic|deviation/],
  ],
  utilities: [
    ['Money & ratios', /percentage|ratio|tip|discount|interest|loan|price|unit-price/],
    [
      'Units & dates',
      /length|weight|temperature|bytes|speed|area|volume|date|age|time|duration|working-day|dpi|resolution/,
    ],
    [
      'Numbers',
      /prime|gcd|factorial|exponent|logarithm|modulo|quadratic|fraction|average|proportion|random|dice/,
    ],
  ],
  design: [
    ['Color', /color|contrast|gradient|palette/],
    ['Layout', /shadow|radius|type-scale|clamp|spacing/],
  ],
  business: [
    ['Documents', /invoice|receipt|billing|gst|packing|quote|credit-note|purchase-order|expense/],
    ['Pricing & income', /profit|margin|markup|break-even|revenue|commission|salary|freelance/],
    ['Marketing metrics', /roas|conversion|ctr|cpm|cpc|utm/],
    ['Finance & tax', /roi|vat|mortgage|interest|amount-in-words/],
  ],
  security: [['Local checks', /checksum|password|integrity|hash/]],
  media: [['Playback & capture', /audio|video|voice|webcam|screen|tone|metronome/]],
  social: [['Post frames', /instagram|linkedin|youtube|social|hashtag|caption|thread/]],
};

const fallback: Record<string, string> = {
  workflows: 'More workflows',
  pdf: 'More PDF tools',
  images: 'More image tools',
  text: 'More text tools',
  files: 'More file tools',
  developer: 'More developer tools',
  data: 'More data tools',
  utilities: 'More utilities',
  design: 'More design tools',
  business: 'More business tools',
  security: 'More security tools',
  media: 'More media tools',
  social: 'More social tools',
};

function rulesFor(category: string): Array<[string, RegExp]> {
  if (category === 'pdf') return pdfGroups;
  if (category === 'images') return imageGroups;
  if (category === 'text') return textGroups;
  return otherGroups[category] ?? [];
}

export function isAvailable(tool: { status: string }): boolean {
  return ['implemented', 'verified', 'released', 'spike'].includes(tool.status);
}

export function toolGroup(tool: { id: string; category: string }): string {
  for (const [name, pattern] of rulesFor(tool.category)) {
    if (pattern.test(tool.id)) return name;
  }
  return fallback[tool.category] ?? 'More tools';
}

export function groupNames(category: string): string[] {
  return [...rulesFor(category).map(([name]) => name), fallback[category] ?? 'More tools'];
}
