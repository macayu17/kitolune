import type { LucideIcon } from 'lucide-react';
import {
  ArrowDownUp,
  ArrowUpDown,
  BookOpen,
  CaseSensitive,
  Contrast,
  FilePlus,
  GitCompare,
  Info,
  Layers,
  ListTree,
  PenLine,
  Ruler,
  Shuffle,
  Square,
  Columns2,
  Copy,
  Crop,
  FileImage,
  FileOutput,
  Files,
  FileType,
  FileText,
  FlipHorizontal2,
  Hash,
  Heading,
  Image,
  RotateCw,
  Scaling,
  SquareSplitHorizontal,
  Scissors,
  Trash2,
  Type,
  Workflow,
} from 'lucide-react';

export const toolPresentation: Record<
  string,
  { icon: LucideIcon; description: string; action: string }
> = {
  'workflow-builder': {
    icon: Workflow,
    description: 'Chain local PDF steps, reuse recipes and save the finished files.',
    action: 'Build a workflow',
  },
  'merge-pdf': {
    icon: Files,
    description: 'Bring separate files together. Keep every page in the order you choose.',
    action: 'Combine your files',
  },
  'split-pdf': {
    icon: Scissors,
    description: 'Separate pages or ranges. Download your parts as PDFs or a ZIP.',
    action: 'Split your file',
  },
  'rotate-pdf': {
    icon: RotateCw,
    description: 'Turn selected pages clockwise. The text stays in the page.',
    action: 'Turn your pages',
  },
  'extract-pdf-pages': {
    icon: FileOutput,
    description: 'Copy the pages you name, in that order, into one PDF.',
    action: 'Extract pages',
  },
  'delete-pdf-pages': {
    icon: Trash2,
    description: 'Leave out the pages you name. At least one page stays.',
    action: 'Remove pages',
  },
  'reorder-pdf': {
    icon: ArrowUpDown,
    description: 'Drag pages or move them from the keyboard. Every page stays.',
    action: 'Reorder pages',
  },
  'reverse-pdf-pages': {
    icon: ArrowDownUp,
    description: 'Put the last page first and keep every page.',
    action: 'Reverse pages',
  },
  'duplicate-pdf-pages': {
    icon: Copy,
    description: 'Repeat the pages you name. The others stay in place.',
    action: 'Duplicate pages',
  },
  'images-to-pdf': {
    icon: Image,
    description: 'Place each PNG or JPEG on its own page without stretching it.',
    action: 'Create a PDF',
  },
  'watermark-pdf': {
    icon: Type,
    description: 'Draw a short line of text on the pages you choose.',
    action: 'Add a watermark',
  },
  'page-numbers-pdf': {
    icon: Hash,
    description: 'Number every page, starting at the number you choose.',
    action: 'Add numbers',
  },
  'pdf-to-images': {
    icon: FileImage,
    description: 'Render the pages you choose as PNG or JPEG images.',
    action: 'Create images',
  },
  'extract-pdf-text': {
    icon: FileText,
    description: 'Read the text layer. A scan is labeled when a page has no text.',
    action: 'Extract text',
  },
  'crop-pdf': {
    icon: Crop,
    description: 'Trim an even margin. Content outside the crop stays in the file.',
    action: 'Crop pages',
  },
  'resize-pdf': {
    icon: Scaling,
    description: 'Scale a page, or fit it on Letter or A4, without turning it into an image.',
    action: 'Resize pages',
  },
  'flip-pdf': {
    icon: FlipHorizontal2,
    description: 'Mirror pages from left to right or from top to bottom.',
    action: 'Flip pages',
  },
  'split-pdf-in-half': {
    icon: SquareSplitHorizontal,
    description: 'Turn one page into a left and right page, or a top and bottom page.',
    action: 'Split a page',
  },
  'n-up-pdf': {
    icon: Columns2,
    description: 'Place two or four pages on one sheet. The text stays selectable.',
    action: 'Make a sheet',
  },
  'pdf-headers-footers': {
    icon: Heading,
    description: 'Add one line at the top, the bottom, or both.',
    action: 'Add a line',
  },
  'pdf-bates-numbering': {
    icon: Hash,
    description: 'Stamp an increasing number at the bottom right.',
    action: 'Number pages',
  },
  'text-to-pdf': {
    icon: FileType,
    description: 'Turn the text you type into letter pages.',
    action: 'Create a PDF',
  },
  'pdf-metadata': {
    icon: Info,
    description: 'Read the title, author, and dates.',
    action: 'Read details',
  },
  'pdf-page-size': {
    icon: Ruler,
    description: 'See each page size and rotation.',
    action: 'Measure pages',
  },
  'pdf-word-count': {
    icon: CaseSensitive,
    description: 'Count words in the text layer.',
    action: 'Count words',
  },
  'pdf-font-inspector': {
    icon: Type,
    description: 'List the fonts named in the file.',
    action: 'List fonts',
  },
  'pdf-outline': {
    icon: ListTree,
    description: 'Read the top-level bookmarks.',
    action: 'Read outline',
  },
  'pdf-margins': {
    icon: Square,
    description: 'Add an even margin and preview it.',
    action: 'Add margin',
  },
  'booklet-pdf': {
    icon: BookOpen,
    description: 'Lay pages out as a simple booklet.',
    action: 'Make a booklet',
  },
  'alternate-mix-pdf': {
    icon: Shuffle,
    description: 'Interleave two PDFs.',
    action: 'Alternate pages',
  },
  'sign-pdf': {
    icon: PenLine,
    description: 'Draw a signature line. Not a digital signature.',
    action: 'Add a line',
  },
  'flatten-pdf': {
    icon: Layers,
    description: 'Draw form values into the page.',
    action: 'Flatten fields',
  },
  'insert-blank-pdf': {
    icon: FilePlus,
    description: 'Add blank pages at the start or end.',
    action: 'Insert pages',
  },
  'remove-blank-pdf-pages': {
    icon: Trash2,
    description: 'Find pages that look blank, then remove them.',
    action: 'Remove blanks',
  },
  'split-pdf-by-size': {
    icon: Scissors,
    description: 'Pack pages into parts under a size you choose.',
    action: 'Split by size',
  },
  'pdf-grayscale-preview': {
    icon: Contrast,
    description: 'Preview pages in grayscale. The file stays in color.',
    action: 'Preview gray',
  },
  'compare-pdfs': {
    icon: GitCompare,
    description: 'See which pages have different text.',
    action: 'Compare text',
  },
  'pdf-studio': {
    icon: BookOpen,
    description: 'Open, zoom and search a PDF. A read-only viewer, right here.',
    action: 'Open the viewer',
  },
};
