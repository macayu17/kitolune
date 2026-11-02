import type { LucideIcon } from 'lucide-react';
import {
  ArrowDownUp,
  ArrowUpDown,
  BookOpen,
  Copy,
  FileOutput,
  Files,
  Hash,
  Image,
  RotateCw,
  Scissors,
  Trash2,
  Type,
} from 'lucide-react';

export const toolPresentation: Record<
  string,
  { icon: LucideIcon; description: string; action: string }
> = {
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
  'pdf-studio': {
    icon: BookOpen,
    description: 'Open, zoom and search a PDF. A read-only viewer, right here.',
    action: 'Open the viewer',
  },
};
