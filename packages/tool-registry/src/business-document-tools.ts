import type { ToolDefinition } from './schema';

const documents = [
  [
    'invoice-generator',
    'Invoice designer',
    'Design an itemized invoice with editable parties, tax, discounts and payment details.',
  ],
  [
    'quote-generator',
    'Quote designer',
    'Prepare an itemized quote with validity dates, terms and a local PDF export.',
  ],
  [
    'receipt-generator',
    'Receipt designer',
    'Create an itemized receipt with payment details and a downloadable PDF.',
  ],
  [
    'bill-generator',
    'Bill designer',
    'Prepare a supplier bill with due dates, line items and totals.',
  ],
  [
    'invoice-hours',
    'Hourly invoice',
    'Invoice hours and rates with exact line rounding and editable payment terms.',
  ],
  [
    'purchase-order',
    'Purchase order',
    'Prepare an itemized purchase order with buyer, supplier and delivery details.',
  ],
  [
    'proforma-invoice',
    'Proforma invoice',
    'Design a preliminary invoice estimate with editable items and terms.',
  ],
  [
    'credit-note',
    'Credit note',
    'Prepare an itemized credit adjustment linked to an original reference.',
  ],
  [
    'packing-slip',
    'Packing slip',
    'Create a shipping checklist with quantities and addresses, without disclosing prices.',
  ],
  [
    'expense-report',
    'Expense report',
    'Prepare a dated expense report with employee, organization and itemized amounts.',
  ],
] as const;

export const businessDocumentTools: ToolDefinition[] = documents.map(
  ([id, title, description]) => ({
    id,
    title,
    category: 'business',
    route: `/business/${id}/`,
    priority: 'P1',
    status: 'implemented',
    inputMime: ['application/json', 'text/plain'],
    outputMime: ['application/pdf', 'application/json'],
    engineId: 'business-documents',
    requiredPack: 'merge-pdf',
    requiresNetwork: false,
    offlineAfterInstall: true,
    fidelity: 'best-effort',
    indexable: false,
    safetyNotes: [
      'Document processing stays in the network-disabled local PDF worker.',
      'Projects are ephemeral until explicitly downloaded. Original imported project files are preserved.',
    ],
    limitations: [
      'Up to 200 items and 100 PDF pages. Three templates, two standard PDF fonts and A4/Letter. Western European text only; unsupported characters are rejected without deleting them.',
      'Sixteen currencies with no exchange-rate conversion. JPY uses whole yen. Discount applies before tax; shipping is not taxed. Calculations are estimates, not a guarantee of tax or legal compliance.',
      'Project imports accept valid version-1 Kitolune JSON files up to 1 MiB. No automatic document persistence.',
      'Physical phones, real Safari and independent legal/compliance review remain open.',
      'PDF page-image previews require browser support; live layout and PDF download remain available when page previews are unsupported.',
    ],
    seo: { title: `${title} | Kitolune`, description, canonicalPath: `/business/${id}/` },
  }),
);
