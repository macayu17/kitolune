import { addedStringTools } from './added-string-tools';
import { imageEffectTools, imageFormatTools } from './image-format-tools';
import { clockTools, speechTool } from './clock-tools';
import { studentTools } from './student-tools';
import { batchTwoTools, cryptoStringTools } from './batch-two-tools';
import { mediaTools } from './media-tools';
import { ocrTools } from './ocr-tools';
import { aiTools } from './ai-tools';
import { businessTools } from './business-tools';
import { businessDocumentTools } from './business-document-tools';
import { businessCodeTools } from './business-code-tools';
import { signatureExtractor } from './business-image-tools';
import { exportTools } from './export-tools';
import { localSectionTools } from './local-tools';
import { moreTools } from './more-tools';
import { pageTools } from './page-tools';
import { plannedTools } from './planned-tools';
import { hasToolRoute, toolDefinitionSchema, type ToolDefinition } from './schema';
import { workflowBuilder } from './workflow-tools';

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

const rotatePdf: ToolDefinition = {
  id: 'rotate-pdf',
  route: '/pdf/rotate/',
  category: 'pdf',
  title: 'Rotate PDF',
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
    'Pages are turned locally without uploading or overwriting the original.',
    'Encrypted PDFs are refused.',
  ],
  limitations: [
    'One PDF, up to 32 MiB and 1,000 pages. The rotated PDF can be up to 64 MiB.',
    'Turns are clockwise by 90, 180, or 270 degrees and add to any rotation already in the file.',
    'Choose every page, or comma-separated pages and ranges such as 1-3, 5. Each page can be listed once.',
    'Page content stays in the file, so text remains selectable. This is not a re-rendered image.',
    'Document-level bookmarks, attachments, form behavior and signature validity are not rebuilt as a new workspace.',
    'Tested in desktop browsers. Very large files may be slow or fail on phones.',
  ],
  seo: {
    title: 'Rotate PDF Pages Privately | Kitolune',
    description:
      'Turn PDF pages 90, 180, or 270 degrees on this device. Keep the original text and download the result when you are ready.',
    canonicalPath: '/pdf/rotate/',
  },
};

const pdfStudio: ToolDefinition = {
  id: 'pdf-studio',
  route: '/pdf/studio/',
  category: 'pdf',
  title: 'PDF Studio',
  priority: 'P0',
  status: 'implemented',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf'],
  engineId: 'embedpdf-pdfium',
  requiredPack: 'pdf-studio',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'best-effort',
  indexable: false,
  safetyNotes: ['The PDF and its edits stay on this device. Download PDF saves a separate copy.'],
  limitations: [
    'Opens one PDF up to 128 MiB (64 MiB on devices with 4 GB of memory or less) in a browser with worker canvas support.',
    'Text selection and text markup require a text layer. Use OCR PDF for image-only scans.',
    'Edits are saved as standard PDF annotations. The original page text cannot be retyped; cover or strike it out instead.',
    'Rotate page and Delete page work on PDFs up to 32 MiB. Deleting a page clears undo history.',
  ],
  seo: {
    title: 'PDF Studio – Highlight and Annotate PDF | Kitolune',
    description:
      'Highlight, underline, draw, sign, add notes, shapes and images, and rotate or delete pages privately. Download an edited copy without uploading the original.',
    canonicalPath: '/pdf/studio/',
  },
};

const splitPdf: ToolDefinition = {
  id: 'split-pdf',
  route: '/pdf/split/',
  category: 'pdf',
  title: 'Split PDF',
  priority: 'P0',
  status: 'implemented',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf', 'application/zip'],
  engineId: 'pdf-lib',
  requiredPack: 'merge-pdf',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'structure-preserving',
  indexable: false,
  safetyNotes: [
    'Pages are copied locally without uploading or overwriting the original.',
    'Encrypted PDFs are refused.',
  ],
  limitations: [
    'One PDF, up to 32 MiB and 1,000 pages. Up to 100 output PDFs and 64 MiB of output PDF data.',
    'Ranges are one-based and non-overlapping. Each comma-separated group becomes one PDF; multiple PDFs download as ZIP.',
    'Split by text accepts up to 100 pages and matches a phrase without regard to case. It requires a text layer and uses the PDF Studio pack for offline text reading.',
    'Split by bookmarks can include nested bookmarks. Only destinations within the PDF are used. Install the PDF Studio pack to read bookmarks offline.',
    'Splitting does not securely erase hidden content or sanitize copied PDF resources.',
    'Page content, rotation and boxes are copied without rasterization. Document-level bookmarks, attachments, form behavior and signature validity are not preserved as a complete workspace.',
    'Tested in desktop browsers. Very large files may be slow or fail on phones.',
  ],
  seo: {
    title: 'Split PDF Privately | Kitolune',
    description:
      'Split a PDF by pages, ranges, bookmarks, or a text marker on your device. Download individual parts as a ZIP.',
    canonicalPath: '/pdf/split/',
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

const existingTools = [
  mergePdf,
  splitPdf,
  rotatePdf,
  ...pageTools,
  ...moreTools,
  ...localSectionTools,
  ...addedStringTools,
  ...batchTwoTools,
  ...cryptoStringTools,
  ...clockTools,
  speechTool,
  ...studentTools,
  ...imageFormatTools,
  ...imageEffectTools,
  ...mediaTools,
  ...ocrTools,
  ...exportTools,
  workflowBuilder,
  ...aiTools,
  ...businessTools,
  ...businessDocumentTools,
  ...businessCodeTools,
  signatureExtractor,
  pdfStudio,
  encryptPdf,
];

// These draft operations do not yet deliver the behavior advertised by their names.
const unfinished = new Set(['html-minifier', 'css-minifier', 'remove-exif', 'redact-image']);

export const tools = [...existingTools, ...plannedTools(existingTools)]
  .map((tool) =>
    unfinished.has(tool.id)
      ? { ...tool, status: 'planned' as const, offlineAfterInstall: false }
      : tool,
  )
  .map((tool) => toolDefinitionSchema.parse(tool));

export function getTool(id: string): ToolDefinition | undefined {
  return tools.find((tool) => tool.id === id);
}

export function toolsWithRoutes(): ToolDefinition[] {
  return tools.filter(hasToolRoute);
}

export function releasedTools(): ToolDefinition[] {
  return tools.filter((tool) => tool.status === 'released');
}
