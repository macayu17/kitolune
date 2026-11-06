import type { ToolDefinition } from './schema';
type Parameters = NonNullable<ToolDefinition['parameters']>;
const number = (key: string, label: string, defaultValue?: string): Parameters[number] => ({
  key,
  label,
  kind: 'number',
  ...(defaultValue === undefined ? {} : { defaultValue }),
});
const select = (
  key: string,
  label: string,
  options: [string, string][],
  defaultValue: string,
): Parameters[number] => ({
  key,
  label,
  kind: 'select',
  defaultValue,
  options: options.map(([value, label]) => ({ value, label })),
});
const definitions: Array<[string, string, string, Parameters, string]> = [
  [
    'tax-split',
    'Tax split calculator',
    'Separate net and tax amounts, then allocate the tax between two named components.',
    [
      number('amount', 'Amount'),
      number('rate', 'Tax rate (%)', '0'),
      select(
        'mode',
        'Tax basis',
        [
          ['included', 'Already included in amount'],
          ['added', 'Add tax to amount'],
        ],
        'included',
      ),
      number('share', 'Component A share (%)', '50'),
      { key: 'namea', label: 'Component A name', kind: 'text', defaultValue: 'Component A' },
      { key: 'nameb', label: 'Component B name', kind: 'text', defaultValue: 'Component B' },
    ],
    'Amounts use two decimal places; rates/shares accept four, from 0% to 100%. For included tax, net rounds first and tax is the remainder. Component A rounds half away from zero; B receives the remaining tax so the components reconcile exactly. This is a user-defined allocation, not a statutory GST-component or tax-liability calculation.',
  ],
  [
    'utm-builder',
    'UTM link builder',
    'Build a campaign link without visiting or uploading the destination.',
    [
      ['url', 'Website URL'],
      ['source', 'Source'],
      ['medium', 'Medium'],
      ['campaign', 'Campaign'],
      ['campaignid', 'Campaign ID (optional)'],
      ['term', 'Term (optional)'],
      ['content', 'Content (optional)'],
    ].map(([key, label]) => ({ key: key!, label: label!, kind: 'text' as const })),
    'HTTP(S) URLs only, up to 8,192 characters. Source, medium and campaign are required. Existing UTM fields are replaced; other query parameters and fragments are preserved. No visits, tracking or analytics are performed here.',
  ],
  [
    'profit-margin',
    'Profit margin',
    'Compare profit, gross margin and markup.',
    [number('cost', 'Cost'), number('price', 'Selling price')],
    'Gross margin uses selling price; markup uses cost. Expenses and taxes are excluded.',
  ],
  [
    'markup-calculator',
    'Markup calculator',
    'Find a selling price from cost and markup.',
    [number('cost', 'Cost'), number('markup', 'Markup (%)')],
    'Markup is applied to cost. A 50% markup is not a 50% margin.',
  ],
  [
    'break-even-calculator',
    'Break-even calculator',
    'Find the whole units and revenue needed to cover fixed costs.',
    [
      number('fixed', 'Fixed costs'),
      number('price', 'Price per unit'),
      number('variable', 'Variable cost per unit'),
    ],
    'Constant price and variable cost. Units round up to the next whole sale.',
  ],
  [
    'revenue-calculator',
    'Revenue calculator',
    'Project sales revenue with discounts and monthly growth.',
    [
      number('units', 'Units sold'),
      number('price', 'Price per unit'),
      number('discount', 'Average discount (%)', '0'),
      number('growth', 'Monthly growth (%)', '0'),
      number('months', 'Projection months', '12'),
    ],
    'The 1–120 month period includes the current month. Units accept 3 decimal places. This is a scenario, not a prediction.',
  ],
  [
    'commission-calculator',
    'Commission calculator',
    'Calculate commission and total pay including a base amount.',
    [
      number('sale', 'Sale amount'),
      number('rate', 'Commission rate (%)'),
      number('base', 'Base pay (optional)', '0'),
    ],
    'One flat rate, before taxes and deductions; tiered commissions are excluded.',
  ],
  [
    'salary-calculator',
    'Salary calculator',
    'Compare hourly, daily, weekly, monthly and annual gross pay.',
    [
      select(
        'mode',
        'I know my',
        [
          ['hourly', 'Hourly rate'],
          ['annual', 'Annual salary'],
        ],
        'hourly',
      ),
      number('amount', 'Amount'),
      number('hours', 'Hours per week', '40'),
      number('weeks', 'Paid weeks per year', '52'),
    ],
    'Gross pay before deductions. Daily pay assumes a 5-day week; weekly pay uses paid weeks.',
  ],
  [
    'roi-calculator',
    'Return on investment',
    'Calculate net profit, ROI and an optional annualized return.',
    [
      number('invested', 'Amount invested'),
      number('returned', 'Amount returned'),
      number('years', 'Holding period in years (optional)'),
    ],
    'One investment and one final return, no interim cash flows, fees or taxes. Annualized return is not an IRR.',
  ],
  [
    'roas-calculator',
    'Return on ad spend',
    'Compare advertising revenue with campaign spend.',
    [number('spend', 'Ad spend'), number('revenue', 'Revenue from ads')],
    'ROAS measures attributed revenue, not profit. Other business costs and attribution accuracy are excluded.',
  ],
  [
    'conversion-rate',
    'Conversion rate',
    'Calculate conversion rate and visitors per conversion.',
    [number('visitors', 'Visitors'), number('conversions', 'Conversions')],
    'Whole counts only. Multiple conversions per visitor can produce a rate above 100%.',
  ],
  [
    'ctr-calculator',
    'Click-through rate',
    'Calculate clicks as a percentage of impressions.',
    [number('impressions', 'Impressions'), number('clicks', 'Clicks')],
    'Whole counts only. Repeated clicks are allowed; campaign attribution is not validated.',
  ],
  [
    'cpm-calculator',
    'Cost per thousand impressions',
    'Calculate campaign cost per 1,000 impressions.',
    [number('spend', 'Campaign cost'), number('impressions', 'Impressions')],
    'Cost is entered in currency units, impressions as whole counts. Result supports four decimal places.',
  ],
  [
    'cpc-calculator',
    'Cost per click',
    'Calculate average campaign cost per click.',
    [number('spend', 'Campaign cost'), number('clicks', 'Clicks')],
    'Cost is entered in currency units, clicks as whole counts. Result supports four decimal places.',
  ],
  [
    'freelance-rate-calculator',
    'Freelance rate calculator',
    'Estimate hourly and day rates from income, costs and billable time.',
    [
      number('income', 'Desired yearly take-home'),
      number('costs', 'Yearly business costs', '0'),
      number('tax', 'Estimated tax rate (%)', '0'),
      number('hours', 'Billable hours per week', '25'),
      number('off', 'Weeks off per year', '0'),
    ],
    'Uses take-home ÷ (1 − estimated tax) + costs. This flat-rate scenario is not a tax calculation.',
  ],
  [
    'vat-calculator',
    'VAT and sales tax calculator',
    'Add tax to a net amount or remove it from an inclusive amount.',
    [
      select(
        'mode',
        'Amount is',
        [
          ['net', 'Before tax — add tax'],
          ['gross', 'Including tax — remove tax'],
        ],
        'net',
      ),
      number('amount', 'Amount'),
      number('rate', 'Tax rate (%)'),
    ],
    'One user-supplied rate from 0–100%, not a determination of applicable tax or GST jurisdiction.',
  ],
  [
    'mortgage-calculator',
    'Mortgage calculator',
    'Estimate fixed-rate repayments with extra payments and a CSV schedule.',
    [
      number('principal', 'Loan amount'),
      number('rate', 'Annual interest rate (%)'),
      number('term', 'Term'),
      select(
        'termUnit',
        'Term unit',
        [
          ['years', 'Years'],
          ['months', 'Months'],
        ],
        'years',
      ),
      number('extra', 'Extra monthly payment', '0'),
    ],
    '1–600 monthly periods, fixed nominal annual rate (4 decimal places) and end-of-month payments. Interest rounds to cents monthly; the last payment settles any rounding remainder. Taxes, insurance, fees, penalties and variable rates are excluded.',
  ],
  [
    'amount-in-words',
    'Amount in words',
    'Write numbers or cheque amounts in English with currency and numbering options.',
    [
      { key: 'amount', label: 'Number or amount', kind: 'text' },
      select(
        'mode',
        'Format',
        [
          ['cheque', 'Cheque or invoice'],
          ['words', 'Number in words'],
        ],
        'cheque',
      ),
      select(
        'currency',
        'Currency (cheque format)',
        [
          ['USD', 'USD'],
          ['EUR', 'EUR'],
          ['GBP', 'GBP'],
          ['INR', 'INR'],
          ['AUD', 'AUD'],
          ['JPY', 'JPY'],
        ],
        'USD',
      ),
      select(
        'numbering',
        'Numbering system',
        [
          ['international', 'International'],
          ['indian', 'Indian — lakh and crore'],
        ],
        'international',
      ),
      select(
        'british',
        'British “and”',
        [
          ['no', 'Without “and” in whole numbers'],
          ['yes', 'Use British “and”'],
        ],
        'no',
      ),
    ],
    'Up to 12 whole digits. Cheque amounts accept 2 decimal places, or whole yen for JPY; number format accepts 4 decimal places. Currencies are not converted.',
  ],
];
export const businessTools: ToolDefinition[] = definitions.map(
  ([id, title, description, parameters, limitation]) => ({
    id,
    title,
    category: 'business',
    route: `/business/${id}/`,
    priority: 'P1',
    status: 'implemented',
    inputMime: ['text/plain'],
    outputMime: ['text/plain'],
    engineId: 'strings',
    requiredPack: 'merge-pdf',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'best-effort',
    indexable: false,
    parameters,
    safetyNotes: [
      'Inputs and calculations stay in a network-disabled worker on this device.',
      'Results are ephemeral unless you explicitly download them; original inputs are preserved.',
    ],
    limitations: [
      limitation,
      ...(id === 'utm-builder'
        ? []
        : [
            'Money inputs support 2 decimal places unless stated otherwise. Use one currency consistently. These estimates are not financial, tax or legal advice.',
          ]),
      'Physical phones and real Safari remain unverified.',
    ],
    seo: { title: `${title} | Kitolune`, description, canonicalPath: `/business/${id}/` },
  }),
);
