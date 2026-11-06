import { hasToolRoute, type ToolDefinition } from './schema';
import { getTool } from './tools';

export type ToolGuide = {
  steps: string[];
  questions?: Array<{ question: string; answer: string }>;
  relatedToolIds: string[];
  article?: { href: string; title: string };
  /** Browser test that fails if this tool's run sends file data or leaves the origin. */
  networkEvidence: string;
};

// Written from each tool's real controls. Rendering a guide never makes a page indexable.
export const toolGuides: Readonly<Record<string, ToolGuide>> = {
  'merge-pdf': {
    article: {
      href: '/guides/merge-pdf-without-uploading/',
      title: 'How to merge PDFs without uploading them',
    },
    steps: [
      'Select Choose PDF files and pick two or more PDFs from this device.',
      'Put the files in the order you want. Use Add PDFs to bring in more.',
      'Select Merge PDFs.',
      'Check the result, then select Download merged PDF.',
    ],
    questions: [
      {
        question: 'Can I pick individual pages from each file?',
        answer:
          'Not here. Whole files are joined in the listed order. To drop pages afterwards, use Delete pages on the merged result.',
      },
      {
        question: 'Can I merge a password-protected PDF?',
        answer: 'No. Encrypted PDFs are refused, and this tool does not remove a password.',
      },
    ],
    relatedToolIds: ['reorder-pdf', 'page-numbers-pdf', 'split-pdf'],
    networkEvidence: 'e2e/merge.spec.ts',
  },
  'split-pdf': {
    steps: [
      'Select Choose a PDF.',
      'Pick Every page, Every N pages or Custom ranges.',
      'For custom ranges, type groups such as 1-3, 5. Each comma-separated group becomes one PDF.',
      'Check the planned outputs and select Split PDF.',
      'Download the split PDF, or the ZIP if there are several parts.',
    ],
    questions: [
      {
        question: 'Does splitting remove hidden content from the file?',
        answer:
          'No. Pages are copied as they are, so splitting is not a way to securely erase or sanitize a document.',
      },
    ],
    relatedToolIds: ['extract-pdf-pages', 'merge-pdf', 'rotate-pdf'],
    networkEvidence: 'e2e/split.spec.ts',
  },
  'rotate-pdf': {
    steps: [
      'Select Choose a PDF.',
      'Choose 90 degrees clockwise, 180 degrees or 270 degrees clockwise.',
      'Rotate all pages, or name pages and ranges such as 1-3, 5.',
      'Select Rotate PDF, then Download rotated PDF.',
    ],
    questions: [
      {
        question: 'What happens to a page that is already rotated?',
        answer:
          'The turn adds to the rotation already stored in the file. Text stays selectable because the page is not re-rendered.',
      },
    ],
    relatedToolIds: ['reorder-pdf', 'split-pdf', 'merge-pdf'],
    networkEvidence: 'e2e/rotate.spec.ts',
  },
  'reorder-pdf': {
    steps: [
      'Select Choose a PDF.',
      'Drag a page row to its new position, or use the move buttons from the keyboard.',
      'Select Reorder pages.',
      'Select Download reordered PDF.',
    ],
    questions: [
      {
        question: 'Can I remove pages while reordering?',
        answer:
          'No. Every page stays in the file exactly once. Use Delete pages or Extract pages to change which pages are kept.',
      },
    ],
    relatedToolIds: ['extract-pdf-pages', 'rotate-pdf', 'merge-pdf'],
    networkEvidence: 'e2e/page-tools.spec.ts',
  },
  'extract-pdf-pages': {
    steps: [
      'Select Choose a PDF.',
      'Type the pages to extract, such as 3, 1-2. The order you type is the order of the result.',
      'Check Pages in the result and select Extract pages.',
      'Select Download extracted PDF.',
    ],
    questions: [
      {
        question: 'How is this different from Split PDF?',
        answer:
          'Extract makes one new PDF from the pages you name, in your order. Split makes separate PDFs from a whole document.',
      },
    ],
    relatedToolIds: ['split-pdf', 'reorder-pdf', 'merge-pdf'],
    networkEvidence: 'e2e/page-tools.spec.ts',
  },
  'images-to-pdf': {
    steps: [
      'Select Choose images and pick PNG or JPEG files.',
      'Put the images in the order you want. Each one becomes its own page.',
      'Set the margin, page size, image scaling and direction.',
      'Select Create PDF, then Download image PDF.',
    ],
    relatedToolIds: ['merge-pdf', 'page-numbers-pdf', 'pdf-to-images'],
    networkEvidence: 'e2e/page-tools.spec.ts',
  },
  'pdf-to-images': {
    steps: [
      'Select Choose a PDF.',
      'Choose 72, 150 or 300 DPI and PNG or JPEG.',
      'Export all pages, or name the pages to export.',
      'Select Create images, then download the image, or the ZIP if there are several.',
    ],
    questions: [
      {
        question: 'Why is the export limited to 24 pages?',
        answer:
          'Rendering pages to images is memory-heavy. For a longer document, export it in several selected ranges.',
      },
    ],
    relatedToolIds: ['images-to-pdf', 'extract-pdf-text', 'extract-pdf-pages'],
    networkEvidence: 'e2e/export-tools.spec.ts',
  },
  'watermark-pdf': {
    steps: [
      'Select Choose a PDF.',
      'Type one line of watermark text.',
      'Set the font, size, color, position and the pages to mark.',
      'Select Add watermark, then Download watermarked PDF.',
    ],
    questions: [
      {
        question: 'Can someone remove the watermark?',
        answer:
          'Possibly. The mark is drawn onto the existing pages, but this does not flatten, sign or lock the file.',
      },
    ],
    relatedToolIds: ['page-numbers-pdf', 'merge-pdf', 'rotate-pdf'],
    networkEvidence: 'e2e/page-tools.spec.ts',
  },
  'page-numbers-pdf': {
    steps: [
      'Select Choose a PDF.',
      'Choose the position and number style.',
      'Set the starting number, and number every page or a chosen range.',
      'Select Add page numbers, then Download numbered PDF.',
    ],
    relatedToolIds: ['watermark-pdf', 'merge-pdf', 'reorder-pdf'],
    networkEvidence: 'e2e/page-tools.spec.ts',
  },
  'extract-pdf-text': {
    steps: [
      'Select Choose a PDF.',
      'Extract all pages or name the pages you want.',
      'Select Extract text and read the result on the page.',
      'Select Download text to save it as a text file.',
    ],
    questions: [
      {
        question: 'Why is a scanned page empty?',
        answer:
          'This tool reads the existing text layer and does not perform OCR. A page with no text layer is marked as a possible scan.',
      },
    ],
    relatedToolIds: ['pdf-to-images', 'extract-pdf-pages', 'split-pdf'],
    networkEvidence: 'e2e/export-tools.spec.ts',
  },
};

export function toolGuide(id: string): ToolGuide | undefined {
  return toolGuides[id];
}

export function relatedGuideTools(guide: ToolGuide): ToolDefinition[] {
  return guide.relatedToolIds
    .map((id) => getTool(id))
    .filter((tool): tool is ToolDefinition => Boolean(tool && hasToolRoute(tool)));
}

/** Derived from registry facts so the copy cannot drift from the engine a tool really loads. */
export function toolPrivacyNote(tool: ToolDefinition): string {
  const engine =
    tool.requiredPack === 'pdf-studio'
      ? 'The PDF Studio pack, built on PDFium, downloads from this site when needed. It reads your file in this browser.'
      : 'Your file is processed by pdf-lib in a worker inside this browser tab.';
  return `${engine} This page's code and assets come from this site. The file, its name and its contents are not sent to Kitolune or anyone else, and a browser test for this tool fails if a run makes a cross-origin or non-GET request.`;
}
