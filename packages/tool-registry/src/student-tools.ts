import { local } from './local-tools';
import type { ToolDefinition } from './schema';

// Tools for the jobs students do most: submitting scans, fitting portal limits, making notes.
const rows: Array<[string, string, string, string, string[], string[], string[]]> = [
  [
    'pdf',
    'scans-to-pdf',
    'Scans to PDF',
    'Capture or choose page photos, straighten them, and save one clean, numbered PDF.',
    [
      'Use your device photo picker or camera. Straightening adds white margins to keep the whole image.',
      'Up to 100 photos. Pages are placed on A4 in the order you set.',
      '“Make it look scanned” turns pages grayscale with white paper; switch it off for color diagrams.',
      'The size limit is met by lowering image quality and resolution, so very low limits make pages blurry.',
    ],
    ['image/jpeg', 'image/png', 'image/webp'],
    ['application/pdf'],
  ],
  [
    'pdf',
    'pdf-size-limit',
    'Make PDF fit a size limit',
    'Shrink a PDF to under 1 MB, 2 MB or any limit a college or exam portal asks for.',
    [
      'First photos are recompressed and text stays selectable. If that is not enough, every page is saved as a picture on A4 and text can no longer be selected.',
      'Up to 200 pages and 32 MiB.',
      'Pages that are not A4 are placed on A4.',
    ],
    ['application/pdf'],
    ['application/pdf'],
  ],
  [
    'pdf',
    'slides-to-notes',
    'Slides to notes',
    'Turn lecture slides into editable bullet-point notes, then save them as a PDF or text file.',
    [
      'Reads the text layer of the PDF. Slides that are pictures need OCR PDF first.',
      'Images and charts are not copied. The notes PDF holds up to 20,000 characters.',
    ],
    ['application/pdf'],
    ['application/pdf', 'text/plain'],
  ],
  [
    'images',
    'exam-photo-resizer',
    'Exam photo & signature resizer',
    'Resize a photo or signature to the pixel size and KB range an exam or college form asks for.',
    [
      'Presets follow the NTA NEET (UG) 2026 bulletin. Rules change every year: check your form’s current notice, or type its numbers in Custom.',
      'The output is always JPEG with a white background behind transparent areas.',
      'This tool does not judge whether a photo meets face, background or recency rules.',
    ],
    ['image/jpeg', 'image/png', 'image/webp'],
    ['image/jpeg'],
  ],
];

export const studentTools: ToolDefinition[] = rows.map(
  ([category, id, title, description, limitations, input, output]) => ({
    ...local(category, id, title, description, limitations[0]!, input, output),
    ...(category === 'pdf' ? { requiredPack: 'merge-pdf' as const } : {}),
    limitations,
  }),
);
