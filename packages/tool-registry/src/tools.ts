import { toolDefinitionSchema, type ToolDefinition } from './schema';

const mergePdf: ToolDefinition = {
  id: 'merge-pdf',
  route: '/pdf/merge/',
  category: 'pdf',
  title: 'Merge PDF',
  priority: 'P0',
  status: 'implemented',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf'],
  engineId: 'pdf-lib',
  requiredPack: 'merge-pdf',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'structure-preserving',
  indexable: false,
  safetyNotes: [
    'Files are assembled in a local worker. The original files are not modified or uploaded.',
    'Encrypted PDFs are refused. This tool does not remove or bypass a password.',
  ],
  limitations: [
    'Whole files are merged in the listed order. Optional previews show the first 40 pages; merging and downloading work without preview support.',
    'Preview requires browser canvas support and the PDF Studio pack when offline.',
    'Choosing individual pages inside one file is a later tool.',
    'This build accepts up to 20 files, 32 MB each, 64 MB together, and 1,000 pages.',
    'The result is assembled, not recompressed or re-rendered.',
    'Document-level bookmarks, forms, attachments, and digital signature validity are not preserved as a complete workspace.',
    'These limits are tested on desktop browsers; physical mobile memory behavior is still unverified.',
  ],
  seo: {
    title: 'Merge PDF Files Privately | Kitolune',
    description:
      'Join PDF files on this device. Change the order, keep the original pages, and download the result without uploading it.',
    canonicalPath: '/pdf/merge/',
  },
};

const pdfStudio: ToolDefinition = {
  id: 'pdf-studio',
  route: '/pdf/studio/',
  category: 'pdf',
  title: 'PDF Studio',
  priority: 'P0',
  status: 'spike',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf'],
  engineId: 'embedpdf-pdfium',
  requiredPack: 'pdf-studio',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'experimental',
  indexable: false,
  safetyNotes: [
    'The experimental viewer renders a local file with PDFium. It does not send the file anywhere.',
    'PDF.js is not used as a fallback in the product.',
  ],
  limitations: [
    'This is a measured viewer spike, not the finished PDF Studio editor.',
    'Requires OffscreenCanvas with 2D support in a worker. Windows Playwright WebKit lacks this capability; real Safari remains unverified.',
    'Annotation, redaction, forms, and export editing are not part of this build.',
    'The PDFium pack is downloaded from this site only when the viewer is opened.',
  ],
  seo: {
    title: 'Experimental PDF Studio | Kitolune',
    description:
      'Open a PDF on this device. View pages, zoom and search text. Editing and text selection are not available in this experimental viewer.',
    canonicalPath: '/pdf/studio/',
  },
};

const encryptPdf: ToolDefinition = {
  id: 'encrypt-pdf',
  route: '/pdf/encrypt-pdf/',
  category: 'pdf',
  title: 'Encrypt PDF',
  priority: 'P1',
  status: 'blocked',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf'],
  engineId: 'qpdf',
  requiredPack: 'qpdf',
  requiresNetwork: false,
  offlineAfterInstall: false,
  fidelity: 'not-applicable',
  indexable: false,
  safetyNotes: [
    'Encryption stays unavailable until a reproducible qpdf WebAssembly build passes an independent check.',
  ],
  limitations: ['No encrypt or unlock page is published in this build.'],
  seo: {
    title: 'Encrypt PDF | Kitolune',
    description: 'Password protection is not available in this build.',
    canonicalPath: '/pdf/encrypt-pdf/',
  },
};

export const tools = [mergePdf, pdfStudio, encryptPdf].map((tool) =>
  toolDefinitionSchema.parse(tool),
);

export function getTool(id: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === id);
}

export function toolsWithRoutes(): ToolDefinition[] {
  return tools.filter(
    (tool) =>
      tool.status === 'implemented' || tool.status === 'verified' || tool.status === 'spike',
  );
}

export function releasedTools(): ToolDefinition[] {
  return tools.filter((tool) => tool.status === 'released');
}
