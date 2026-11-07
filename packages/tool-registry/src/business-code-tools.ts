import type { ToolDefinition } from './schema';

export const businessCodeTools: ToolDefinition[] = [
  [
    'qr-code-generator',
    'QR code generator',
    'Create QR codes for links, text, Wi-Fi, email, phone, SMS, contacts and locations.',
  ],
  [
    'vcard-qr',
    'Contact QR',
    'Create a vCard contact QR code with editable colors and local SVG or PNG exports.',
  ],
  [
    'barcode-generator',
    'Barcode generator',
    'Create Code 128, Code 39, EAN-13, EAN-8 and UPC-A barcodes on this device.',
  ],
].map(([id, title, description]) => ({
  id: id!,
  title: title!,
  category: 'business',
  route: `/business/${id}/`,
  priority: 'P1',
  status: 'implemented',
  inputMime: ['text/plain'],
  outputMime: ['image/svg+xml', 'image/png'],
  engineId: 'bwip-js',
  requiredPack: 'merge-pdf',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'best-effort',
  indexable: false,
  safetyNotes: [
    'Encoded content stays in a network-disabled local worker. URLs are never visited and content is not saved automatically.',
  ],
  limitations: [
    'QR content is limited to 1,800 UTF-8 bytes and may need to be shorter at higher error correction. Quiet zones are at least four modules. Dark-on-light colors require 4.5:1 contrast.',
    'Barcodes accept up to 80 characters. EAN/UPC require their complete valid check digit; Code 128 supports printable ASCII and Code 39 its uppercase alphabet.',
    'PNG widths are 512, 1,024 or 2,048 pixels. SVG preserves vector bars and modules. Test the final exported code at its intended print size with the target scanner; scan reliability is not guaranteed.',
    'Test printed codes with the scanner or app you plan to use.',
  ],
  seo: {
    title: `${title} | Kitolune`,
    description: description!,
    canonicalPath: `/business/${id}/`,
  },
}));
