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
      'Pick every page, a fixed group size, custom ranges, a text marker, or bookmarks.',
      'For custom ranges, enter groups such as 1-3, 5. For text, enter a phrase present at the start of each new section.',
      'Select Split PDF.',
      'Download the split PDF, or the ZIP if there are several parts.',
    ],
    questions: [
      {
        question: 'How does splitting by bookmarks work?',
        answer:
          'Each bookmarked page starts a part. Pages before the first bookmark stay together. Turn on Include nested bookmarks to split at subsections too.',
      },
      {
        question: 'Does splitting remove hidden content from the file?',
        answer:
          'No. Pages are copied as they are, so splitting is not a way to securely erase or sanitize a document.',
      },
    ],
    relatedToolIds: ['extract-pdf-pages', 'merge-pdf', 'ocr-pdf'],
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
  'pdf-extract-odd-even': {
    steps: [
      'Choose a PDF and pick Odd pages or Even pages.',
      'Check Pages in the result, then select Extract pages.',
      'Download the extracted PDF. Run the other set if you need both sides of the scan.',
    ],
    questions: [
      {
        question: 'How does the tool decide which pages are odd?',
        answer:
          'It counts from the first page in the file. Printed page numbers and page labels do not affect the selection.',
      },
    ],
    relatedToolIds: ['extract-pdf-pages', 'split-pdf', 'alternate-mix-pdf'],
    networkEvidence: 'e2e/pdf-finishing.spec.ts',
  },
  'pdf-add-date': {
    steps: [
      'Choose a PDF and select the date to stamp.',
      'Choose Header, Footer or Both and pick the pages to label.',
      'Check the preview, select Add date and download the dated PDF.',
    ],
    questions: [
      {
        question: 'Does the tool change the date stored in the PDF metadata?',
        answer:
          'The selected date is visible text drawn onto the pages you choose. It is separate from the document’s metadata dates.',
      },
    ],
    relatedToolIds: ['pdf-headers-footers', 'page-numbers-pdf', 'pdf-bates-numbering'],
    networkEvidence: 'e2e/pdf-finishing.spec.ts',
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
      'Choose 72, 150 or 300 DPI and PNG, JPEG, WebP or TIFF.',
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
  'pdf-page-size': {
    steps: [
      'Choose a PDF. The page report appears after the file is read.',
      'Check the page total and counts by displayed orientation.',
      'Review the dimensions and rotation for each page, or select Download sizes.',
    ],
    questions: [
      {
        question: 'Can a portrait-shaped page count as landscape?',
        answer:
          'Yes. A portrait-shaped page rotated by 90 or 270 degrees displays in landscape. The report keeps the stored dimensions and uses the displayed orientation for the count.',
      },
    ],
    relatedToolIds: ['pdf-metadata', 'rotate-pdf', 'resize-pdf'],
    networkEvidence: 'e2e/export-tools.spec.ts',
  },
  'pdf-organizer': {
    steps: [
      'Choose a PDF. Select a page to rotate, duplicate or remove it.',
      'Drag a page or use the up and down buttons to move it. Select Undo to reverse an edit.',
      'Select Save organized PDF, then download the finished copy.',
    ],
    questions: [
      {
        question: 'Can I edit pages without dragging?',
        answer:
          'Yes. Select a page and use the labeled move buttons. They work with touch and keyboard navigation.',
      },
    ],
    relatedToolIds: ['reorder-pdf', 'rotate-pdf', 'pdf-studio'],
    networkEvidence: 'e2e/pdf-finishing.spec.ts',
  },
  'pdf-to-csv': {
    steps: [
      'Choose a PDF and enter the pages with the table.',
      'Line up the dividers with column gaps. Adjust the row tolerance if text joins the wrong row.',
      'Choose CSV or Excel workbook, extract the table, and check the rows before downloading.',
    ],
    questions: [
      {
        question: 'Does this extract an image of a table?',
        answer:
          'This tool reads selectable PDF text. Run OCR first for a scanned page, then verify the extracted rows.',
      },
    ],
    relatedToolIds: ['ocr-pdf', 'extract-pdf-text', 'csv-to-pdf'],
    networkEvidence: 'e2e/pdf-table.spec.ts',
  },
  'deskew-pdf': {
    steps: [
      'Choose a scanned PDF.',
      'Pick a page and adjust the correction angle until it looks straight.',
      'Select Save straightened PDF and download the new copy.',
    ],
    questions: [
      {
        question: 'Will the output still have selectable text?',
        answer:
          'The straightened copy contains page images. Run OCR PDF on that copy to create a new selectable text layer.',
      },
    ],
    relatedToolIds: ['scans-to-pdf', 'ocr-pdf', 'rotate-pdf'],
    networkEvidence: 'e2e/pdf-display.spec.ts',
  },
  'pdf-screenshot': {
    steps: [
      'Choose a PDF and page.',
      'Draw the capture area or enter the four edges.',
      'Choose a resolution, select Capture PNG, and download the image.',
    ],
    questions: [
      {
        question: 'What does the PNG include?',
        answer:
          'It captures the selected part of the displayed page, including visible marks and form values.',
      },
    ],
    relatedToolIds: ['pdf-to-images', 'crop-pdf', 'pdf-presentation'],
    networkEvidence: 'e2e/pdf-display.spec.ts',
  },
  'pdf-presentation': {
    steps: [
      'Choose a PDF.',
      'Select Start presentation.',
      'Move with the arrow keys or with Previous page and Next page. Use Exit presentation to return.',
    ],
    questions: [
      {
        question: 'Can I present without an internet connection?',
        answer: 'Yes, after installing the PDF Studio pack from Offline setup.',
      },
    ],
    relatedToolIds: ['pdf-studio', 'pdf-screenshot'],
    networkEvidence: 'e2e/pdf-display.spec.ts',
  },
  'pdf-structure': {
    steps: [
      'Choose a PDF.',
      'Review the version, embedded resources and annotation types.',
      'Select Download structure report to keep a text copy.',
    ],
    questions: [
      {
        question: 'Does the report validate tagging or fast web view?',
        answer:
          'It shows what the file declares. Accessibility and linearization need separate validation.',
      },
    ],
    relatedToolIds: ['pdf-size-analyzer', 'pdf-metadata', 'extract-pdf-attachments'],
    networkEvidence: 'e2e/pdf-inspection.spec.ts',
  },
  'extract-pdf-attachments': {
    steps: ['Choose a PDF.', 'Select Extract attachments.', 'Download the ZIP.'],
    questions: [
      {
        question: 'Can I extract a file embedded as an annotation?',
        answer:
          'Yes. The tool reads standard attachment annotations and associated files, as well as the document attachment list.',
      },
    ],
    relatedToolIds: ['pdf-structure', 'pdf-size-analyzer'],
    networkEvidence: 'e2e/pdf-inspection.spec.ts',
  },
  'extract-pdf-images': {
    steps: [
      'Choose a PDF.',
      'Select Extract images, then download the ZIP.',
      'If the ZIP includes a skipped-images report, check which formats this tool supports.',
    ],
    questions: [
      {
        question: 'How is this different from PDF to Images?',
        answer:
          'This tool copies embedded image objects. PDF to Images makes a picture of each whole page, including its text and layout.',
      },
    ],
    relatedToolIds: ['pdf-to-images', 'pdf-structure', 'pdf-size-analyzer'],
    networkEvidence: 'e2e/pdf-inspection.spec.ts',
  },
  'pdf-size-analyzer': {
    steps: [
      'Choose a PDF. The size breakdown appears once the file is read.',
      'Compare the stored bytes used by images, embedded fonts, page content, and attachments.',
      'Check the PDF version or select Download size report.',
    ],
    questions: [
      {
        question: 'Why do the stream sizes differ from the total file size?',
        answer:
          'The total includes indexes, headers and any older revisions. The breakdown counts the stored bytes of streams in the parsed document once each.',
      },
    ],
    relatedToolIds: ['compress-pdf', 'pdf-metadata', 'pdf-page-size'],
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
          'This tool reads the existing text layer and does not perform OCR. A page with no text layer is marked as a possible scan; use OCR PDF to recognize its text.',
      },
    ],
    relatedToolIds: ['pdf-to-images', 'extract-pdf-pages', 'split-pdf'],
    networkEvidence: 'e2e/export-tools.spec.ts',
  },
  'compress-pdf': {
    article: {
      href: '/guides/compress-pdf-without-uploading/',
      title: 'How to compress a PDF without uploading it',
    },
    steps: [
      'Select Choose a PDF.',
      'Optionally select Show document preview to check it is the right file.',
      'Select Compress PDF.',
      'If the result is smaller, download it. If it is not, your original stays as it was and no download is offered.',
    ],
    questions: [
      {
        question: 'Why did my PDF not get smaller?',
        answer:
          'Only plain JPEG photos inside the PDF are recompressed. A PDF made mostly of text, vector drawings, PNG images or CMYK images has little this tool can shrink, so it keeps the original rather than hand you a bigger file.',
      },
      {
        question: 'Will the text and layout change?',
        answer:
          'No. Text stays selectable and page sizes stay the same. Photos with a long edge above 1600 pixels are scaled down to 1600 pixels and saved again as JPEG.',
      },
    ],
    relatedToolIds: ['image-compress', 'split-pdf', 'delete-pdf-pages'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'delete-pdf-pages': {
    steps: [
      'Select Choose a PDF, or drop one on the page.',
      'Under Pages to remove, type the pages to leave out, such as 2, 5-7.',
      'Check the list of pages that will be kept.',
      'Select Remove pages, then download the new PDF.',
    ],
    questions: [
      {
        question: 'Can I delete every page?',
        answer: 'No. At least one page has to stay, and the tool tells you before it runs.',
      },
      {
        question: 'Is the removed content gone for good?',
        answer:
          'The pages you name are left out of the new file. This is not a secure way to scrub hidden data from the pages you keep.',
      },
    ],
    relatedToolIds: ['extract-pdf-pages', 'reorder-pdf', 'split-pdf'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'crop-pdf': {
    steps: [
      'Select Choose a PDF, or drop one on the page.',
      'Choose a margin: Quarter inch, Half inch or One inch.',
      'Choose All pages, or Selected pages and type them.',
      'Select Crop pages, then download the cropped PDF.',
    ],
    questions: [
      {
        question: 'Does cropping delete what is outside the margin?',
        answer:
          'No. It changes the visible area of each page. The text and images outside it stay in the file, so do not use it to hide private details.',
      },
    ],
    relatedToolIds: ['resize-pdf', 'rotate-pdf', 'split-pdf'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'jpg-to-pdf': {
    steps: [
      'Select Choose JPEG images and pick one or more photos.',
      'Each image becomes its own page.',
      'Select Create PDF, then download it.',
    ],
    questions: [
      {
        question: 'Can I add PNG or WebP images?',
        answer:
          'Not here, this tool takes JPEG only. Images to PDF accepts PNG as well, with settings for margin and page size.',
      },
    ],
    relatedToolIds: ['images-to-pdf', 'merge-pdf', 'compress-pdf'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'pdf-to-jpg': {
    steps: [
      'Select Choose a PDF, or drop one on the page.',
      'Choose 72, 150 or 300 DPI. Higher DPI gives sharper, larger images.',
      'Export all pages, or choose Selected pages and type them.',
      'Select Create images. One page downloads as a JPEG, several pages as a ZIP.',
    ],
    questions: [
      {
        question: 'How many pages can I convert at once?',
        answer: 'Up to 24 pages per run. For a longer PDF, convert it in several page ranges.',
      },
      {
        question: 'Why is the background white instead of transparent?',
        answer: 'JPEG has no transparency. Choose PNG and Transparent background instead.',
      },
    ],
    relatedToolIds: ['pdf-to-images', 'jpg-to-pdf', 'extract-pdf-text'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'image-compress': {
    article: {
      href: '/guides/compress-images-without-uploading/',
      title: 'How to compress images without uploading them',
    },
    steps: [
      'Select Choose an image.',
      'The smaller JPEG is made right away. Check it in the preview.',
      'Select Download.',
    ],
    questions: [
      {
        question: 'How much quality is lost?',
        answer:
          'The image is saved as a JPEG at 80 percent quality, which is usually hard to tell apart from the original at normal viewing size. The pixel size stays the same.',
      },
      {
        question: 'What happens to a transparent PNG?',
        answer:
          'JPEG has no transparency, so transparent areas become white. Resize image saves PNG, so it can make the image smaller and keep transparency.',
      },
    ],
    relatedToolIds: ['image-resize', 'batch-image-compress', 'png-to-jpg'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'image-resize': {
    article: {
      href: '/guides/compress-images-without-uploading/',
      title: 'How to compress images without uploading them',
    },
    steps: [
      'Select Choose an image.',
      'Type the size you want in Long edge in pixels. The default is 1200.',
      'Select Update preview, then Download.',
    ],
    questions: [
      {
        question: 'Can it make a small image bigger?',
        answer:
          'No. An image that is already smaller than the size you set is kept at its own size, because enlarging only adds blur.',
      },
      {
        question: 'Will the image be stretched?',
        answer:
          'No. The width and height change together, so the shape stays the same. The result is saved as PNG.',
      },
    ],
    relatedToolIds: ['image-compress', 'batch-image-resize', 'image-convert'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'image-convert': {
    steps: [
      'Select Choose an image. JPEG, WebP and other formats your browser can open all work.',
      'Check the preview.',
      'Select Download to save it as PNG.',
    ],
    questions: [
      {
        question: 'Can I convert to JPEG or WebP here?',
        answer: 'This tool saves PNG. Use PNG to JPG for JPEG, or WebP convert for WebP.',
      },
    ],
    relatedToolIds: ['png-to-jpg', 'jpg-to-png', 'webp-convert'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'png-to-jpg': {
    steps: ['Select Choose an image and pick a PNG.', 'Check the preview.', 'Select Download.'],
    questions: [
      {
        question: 'What happens to transparent areas?',
        answer: 'JPEG cannot store transparency, so transparent areas become white.',
      },
    ],
    relatedToolIds: ['jpg-to-png', 'image-compress', 'image-convert'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'jpg-to-png': {
    steps: ['Select Choose an image and pick a JPEG.', 'Check the preview.', 'Select Download.'],
    questions: [
      {
        question: 'Does converting to PNG improve quality?',
        answer:
          'No. The pixels are copied exactly as they are, so detail already lost to JPEG compression does not come back. Camera details such as location are not copied.',
      },
    ],
    relatedToolIds: ['png-to-jpg', 'image-resize', 'image-convert'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'word-counter': {
    steps: [
      'Paste or type your text in Input.',
      'Select Run tool to see the word count.',
      'Select Download result if you want to keep it.',
    ],
    questions: [
      {
        question: 'How are words counted?',
        answer:
          'Anything between spaces, tabs or line breaks counts as one word, so "well-known" and "2026" each count once.',
      },
    ],
    relatedToolIds: ['character-counter', 'line-counter', 'case-converter'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'case-converter': {
    steps: [
      'Paste or type your text in Input.',
      'Under Case, choose lower, upper or title.',
      'Select Run tool, then Download result.',
    ],
    questions: [
      {
        question: 'How does title case work?',
        answer:
          'Each word starts with a capital letter, including short words such as "and" or "of". Check names and titles that follow a style guide.',
      },
    ],
    relatedToolIds: ['word-counter', 'character-counter', 'line-counter'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'json-formatter': {
    steps: [
      'Paste your JSON in Input.',
      'Select Run tool. The result is indented with two spaces.',
      'Select Download result, or copy it from the result box.',
    ],
    questions: [
      {
        question: 'What if my JSON has a mistake?',
        answer:
          'You get an error message instead of a result, and your input is left as it was. JSON validator checks a file without changing it.',
      },
    ],
    relatedToolIds: ['json-validator', 'json-minifier', 'json-to-csv'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'json-validator': {
    steps: [
      'Paste your JSON in Input.',
      'Select Run tool.',
      "Read the result. Valid JSON shows Valid JSON. Anything else shows your browser's error message, which usually points to where parsing stopped.",
    ],
    questions: [
      {
        question: 'Does it change my JSON?',
        answer:
          'No. It only checks the text. Format JSON indents it and Minify JSON removes the whitespace.',
      },
      {
        question: 'Are comments or trailing commas allowed?',
        answer:
          'No. The check follows standard JSON, so comments, trailing commas and single-quoted strings are reported as errors.',
      },
    ],
    relatedToolIds: ['json-formatter', 'json-minifier', 'json-diff'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'html-encode': {
    steps: [
      'Type or paste your text in Input.',
      'Select Run tool. The characters & < > " and \' become &amp; &lt; &gt; &quot; and &#39;.',
      'Select Download result, or copy it from the result box.',
    ],
    questions: [
      {
        question: 'Are accented letters and emoji encoded too?',
        answer:
          'No. Only those five characters change. Everything else is kept as it is, which displays correctly on a UTF-8 page.',
      },
      {
        question: 'Can I use the result inside JavaScript, CSS or a URL?',
        answer:
          'No. This escaping is for text between HTML tags and inside quoted attribute values. Use URL encode for links.',
      },
    ],
    relatedToolIds: ['html-decode', 'url-encode', 'markdown-to-html'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'hex-to-binary': {
    steps: [
      'Paste hex bytes in Input, such as 48 65 6c 6c 6f. Spaces and line breaks are ignored.',
      'Select Run tool. Each byte becomes eight binary digits, separated by spaces.',
      'Select Download result, or copy it from the result box.',
    ],
    questions: [
      {
        question: 'Can I paste values like 0x48 or 48,65?',
        answer:
          'No. Use only hex digits and spaces, with two digits per byte. A 0x prefix, commas or an odd number of digits shows an error.',
      },
    ],
    relatedToolIds: ['binary-to-hex', 'hex-to-text', 'text-to-hex'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'hex-viewer': {
    steps: [
      'Select Choose a file, or drop one on the page.',
      'Read the first 256 bytes, shown as hex with two digits per byte.',
      'Choose another file to look at it instead.',
    ],
    questions: [
      {
        question: 'Why do I only see the start of the file?',
        answer:
          'Only the first 256 bytes are read. That covers the header where most formats identify themselves, and large files open instantly.',
      },
      {
        question: 'How do I find out what type of file it is?',
        answer:
          'Use File type detector, which checks the opening bytes against common format signatures.',
      },
    ],
    relatedToolIds: ['file-type-detector', 'file-checksum', 'file-metadata'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'password-generator': {
    steps: [
      'Select Run tool to make a new 16-character password.',
      'Select Run tool again for a different one.',
      'Copy the password into your password manager.',
    ],
    questions: [
      {
        question: 'Is the password random enough?',
        answer:
          "It uses the browser's secure random source, the same one used for encryption keys. Each password is 16 characters drawn from 62 letters, digits and symbols, about 95 bits of randomness.",
      },
      {
        question: 'Is the password saved anywhere?',
        answer: 'No. It is made on this device and is not sent anywhere.',
      },
    ],
    relatedToolIds: ['uuid-generator', 'random-string', 'hash-generator'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'csv-to-json': {
    steps: [
      'Paste your CSV in Input. The first row is used for the property names.',
      'Select Run tool.',
      'Check the JSON, then select Download result.',
    ],
    questions: [
      {
        question: 'Are numbers turned into JSON numbers?',
        answer:
          'No. Every value stays as text, so "007" keeps its zeros. Convert types in your own code if you need numbers.',
      },
      {
        question: 'How big can the CSV be?',
        answer: 'Up to 10,000 rows, including the header, and 256 columns.',
      },
    ],
    relatedToolIds: ['json-to-csv', 'csv-validator', 'json-formatter'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'csv-analyzer': {
    steps: [
      'Paste a CSV or choose a file. Put column names in the first row.',
      'Select Run tool to count rows, columns, empty cells and repeated rows.',
      'Download the report as text. Use the missing value analyzer to find which columns have gaps.',
    ],
    questions: [
      {
        question: 'Why does the CSV have fewer rows than my text editor shows?',
        answer:
          'The first record is the header. A line break inside a quoted cell also stays in that record, so it does not count as a new row.',
      },
      {
        question: 'What counts as a repeated row?',
        answer:
          'Every cell has to match an earlier row, including spaces and capitalization. Three copies of a row count as two repeats.',
      },
    ],
    relatedToolIds: ['csv-missing', 'csv-duplicate-rows', 'csv-validator'],
    networkEvidence: 'e2e/data-tools.spec.ts',
  },
  'csv-missing': {
    steps: [
      'Paste a CSV or choose a file with a header.',
      'Select Run tool to get an empty-cell count for each column in its original order.',
      'Review or download the report. Cells containing spaces or placeholder text do not count as empty.',
    ],
    questions: [
      {
        question: 'Does the report distinguish columns with the same name?',
        answer:
          'Yes. Each report line starts with the column number, so two columns with identical or blank headers still have separate counts.',
      },
    ],
    relatedToolIds: ['csv-analyzer', 'csv-column-picker', 'csv-validator'],
    networkEvidence: 'e2e/data-tools.spec.ts',
  },
  'csv-column-picker': {
    steps: [
      'Paste a CSV or choose a file with a header.',
      'Enter the column numbers in the order you want them. Enter 3, 1 to keep the third and first columns.',
      'Select Run tool, check the output, then download the new CSV.',
    ],
    questions: [
      {
        question: 'How do I move a column without removing the others?',
        answer:
          'List all the column numbers in the new order. For a three-column CSV, 3, 1, 2 moves the third column to the front and keeps both of the others.',
      },
    ],
    relatedToolIds: ['csv-analyzer', 'csv-missing', 'csv-merge'],
    networkEvidence: 'e2e/data-tools.spec.ts',
  },
  'csv-merge': {
    steps: [
      'Paste or choose the two CSV files in the order you want their rows.',
      'Check that their headers use the same column names in the same order.',
      'Select Run tool, then download the combined CSV. The header appears once and repeated rows stay in the output.',
    ],
    questions: [
      {
        question: 'Can I combine two files with the same columns in different orders?',
        answer:
          'First use CSV Column Picker to put the columns in the same order. Merge CSV Files then checks the headers and appends the second file’s rows below the first.',
      },
    ],
    relatedToolIds: ['csv-column-picker', 'csv-validator', 'csv-duplicate-rows'],
    networkEvidence: 'e2e/data-tools.spec.ts',
  },
  'csv-delimiter-converter': {
    steps: [
      'Paste your table or choose a UTF-8 file.',
      'Set the input delimiter to the separator the file already uses, then choose the output delimiter.',
      'Select Run tool and download the new table. Fields are quoted as needed for the output delimiter.',
    ],
    questions: [
      {
        question: 'What happens if a value contains the new delimiter?',
        answer:
          'The converter wraps that value in double quotes. Commas, tabs and pipes inside cell values stay part of the cell.',
      },
      {
        question: 'What format will the download use?',
        answer:
          'A comma-separated download uses .csv. A tab-separated download uses .tsv. Semicolon and pipe output use .txt.',
      },
    ],
    relatedToolIds: ['csv-formatter', 'csv-to-tsv', 'tsv-to-csv'],
    networkEvidence: 'e2e/data-tools.spec.ts',
  },
  'zip-creator': {
    steps: [
      'Select Choose files and pick up to 20 files.',
      'The ZIP is made right away. Files with the same name are numbered so none is replaced.',
      'Select Download ZIP.',
    ],
    questions: [
      {
        question: 'Is the ZIP password-protected?',
        answer: 'No. The ZIP is not encrypted, so anyone who gets the file can open it.',
      },
    ],
    relatedToolIds: ['zip-extractor', 'compress-pdf', 'image-compress'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'zip-extractor': {
    steps: [
      'Select Choose a file and pick a ZIP.',
      'Every file inside is listed with its folder path.',
      'Select Download next to each file you want.',
    ],
    questions: [
      {
        question: 'Why was my ZIP refused?',
        answer:
          'ZIPs over 32 MiB, with more than 200 files or 64 MiB once unpacked, are refused. So are entries that try to reach a parent folder and uncommon compression methods.',
      },
    ],
    relatedToolIds: ['zip-creator', 'csv-to-json', 'json-formatter'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'percentage-calculator': {
    steps: [
      'Type the percent in Percentage, such as 15.',
      'Type the number in Value, such as 80.',
      'Select Calculate. The answer, here 12, appears below.',
    ],
    questions: [
      {
        question: 'How do I work out a percent change instead?',
        answer: 'Use Percentage change, which compares an old and a new value.',
      },
    ],
    relatedToolIds: ['percentage-change', 'discount-calculator', 'unit-converter'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'unit-converter': {
    steps: [
      'Choose a Measurement, such as Length or Temperature.',
      'Type the Value and pick the From and To units.',
      'Read the result, or select Copy result.',
    ],
    questions: [
      {
        question: 'How accurate are the results?',
        answer:
          'Results are rounded to 12 significant digits, which is more than enough for everyday use.',
      },
      {
        question: 'Can I convert a temperature difference?',
        answer:
          'No. Temperatures are converted as readings, so 10 °C becomes 50 °F. A change of 10 °C is a change of 18 °F.',
      },
    ],
    relatedToolIds: ['length-converter', 'temperature-converter', 'percentage-calculator'],
    networkEvidence: 'e2e/tool-guides.spec.ts',
  },
  'qr-code-generator': {
    steps: [
      'Choose a Content type: Link, Text, Wi-Fi, Email, Phone, SMS, Contact or Location.',
      'Fill in the fields, such as the Website URL.',
      'Optionally pick the error correction level and the PNG width.',
      'Select Generate QR code, then Download SVG or Download PNG.',
    ],
    questions: [
      {
        question: 'Do these QR codes expire?',
        answer:
          'No. The content is stored in the code itself, with no redirect or tracking link, so it keeps working as long as the content does.',
      },
      {
        question: 'Which file should I use for printing?',
        answer:
          'SVG stays sharp at any size. Test the printed code with the phone or scanner you expect people to use.',
      },
    ],
    relatedToolIds: ['vcard-qr', 'invoice-generator', 'url-encode'],
    networkEvidence: 'e2e/business-codes.spec.ts',
  },
  'invoice-generator': {
    steps: [
      'Fill in the invoice number, dates, currency, and the From and Bill to details.',
      'Add line items with a description, quantity and unit price.',
      'Set tax, discount and shipping if you need them.',
      'Check the Live layout, then select Generate PDF.',
      'Optionally select Save project to keep a JSON copy you can open later.',
    ],
    questions: [
      {
        question: 'Is my invoice saved online?',
        answer:
          'No. Nothing is saved for you. Use Save project to keep a JSON file on your device and Open project to continue later.',
      },
      {
        question: 'Does it calculate tax correctly for my country?',
        answer:
          'It applies the rate you enter, with the discount taken before tax and shipping untaxed. The totals are estimates, so check them against your local rules.',
      },
    ],
    relatedToolIds: ['proforma-invoice', 'credit-note', 'qr-code-generator'],
    networkEvidence: 'e2e/business-documents.spec.ts',
  },
  'pdf-to-word': {
    steps: [
      'Select Choose a PDF, or select Try a sample PDF.',
      'Check the preview of the text that was read.',
      'Select Download Word document to save a .docx file.',
    ],
    questions: [
      {
        question: 'Will the Word file look exactly like the PDF?',
        answer:
          'No. The text and paragraphs come across, with a page break for each PDF page, so you can edit them. Images, tables, columns and fonts are not rebuilt.',
      },
      {
        question: 'Why is my Word document empty?',
        answer:
          'The PDF is probably a scan, which has pictures of text rather than text. Run OCR PDF first to recognize the words.',
      },
      {
        question: 'Is my PDF uploaded to convert it?',
        answer:
          'No. The text is read and the .docx file is written inside this browser tab, so the file stays on your device.',
      },
    ],
    relatedToolIds: ['ocr-pdf', 'pdf-to-html', 'extract-pdf-text'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'local-pdf-summary': {
    steps: [
      'Select Choose a PDF, or select Try a sample PDF.',
      'Read the key sentences and the key terms.',
      'Choose how many sentences you want, then select Download summary.',
    ],
    questions: [
      {
        question: 'Does this use AI or ChatGPT?',
        answer:
          'No. It is an extractive summary: it scores each sentence by how often its important words appear in the document and quotes the best ones in their original order. Nothing is sent to an AI service.',
      },
      {
        question: 'Can it summarize a scanned PDF?',
        answer: 'Only after OCR. A scan has no text layer, so run OCR PDF first.',
      },
    ],
    relatedToolIds: ['text-summarizer', 'ocr-pdf', 'pdf-to-word'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'markdown-to-pdf': {
    steps: [
      'Paste Markdown, open a .md file, or select Try an example.',
      'Check the letter page preview.',
      'Select Create PDF, then Download text PDF.',
    ],
    questions: [
      {
        question: 'Are headings, lists and links kept?',
        answer:
          'They are laid out as plain text: headings in capitals, list items with bullets, and links followed by their address. Images and tables are not drawn.',
      },
    ],
    relatedToolIds: ['html-to-pdf', 'csv-to-pdf', 'text-to-pdf'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'fill-pdf-form': {
    steps: [
      'Select Choose a PDF form, or select Try a sample PDF.',
      'Type into the text fields, tick boxes and pick options from the lists.',
      'Tick Flatten if the answers should no longer be editable.',
      'Select Save filled PDF, then Download filled PDF.',
    ],
    questions: [
      {
        question: 'Why does it say my PDF has no fields?',
        answer:
          'Only fillable (AcroForm) fields can be filled. A printed form that was scanned or saved without fields has nothing to fill; use Visual signature to place text on it instead.',
      },
      {
        question: 'What does Flatten do?',
        answer:
          'It turns the answers into ordinary page content and removes the form fields, so the form can be shared without being changed.',
      },
    ],
    relatedToolIds: ['sign-pdf', 'flatten-pdf', 'edit-pdf-info'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'ocr-pdf': {
    steps: [
      'Select Choose a scanned PDF, or select Try a sample PDF.',
      'Select Recognize text. The first run loads the OCR engine, about 7 MB, from this site.',
      'Check the recognized text page by page.',
      'Select Download searchable PDF to keep the page images with a text layer, or Download text for the plain-text result.',
    ],
    questions: [
      {
        question: 'Which languages can it read?',
        answer: 'English for now. Other languages may come out garbled.',
      },
      {
        question: 'Is my scan uploaded to an OCR service?',
        answer:
          'No. The OCR engine runs in a worker inside this browser tab, and its files come from this site. The page cannot connect to other sites.',
      },
      {
        question: 'How accurate is it?',
        answer:
          'Clean, straight printed pages usually read well. Low contrast, skewed pages and handwriting do not. Check names, numbers and amounts before you rely on them.',
      },
      {
        question: 'Can I make a long PDF searchable?',
        answer:
          'Yes. Scans up to 1,000 pages and 32 MiB are read page by page, and the searchable PDF covers every page. A long book can take several minutes; the progress line shows the time left, and you can cancel at any point.',
      },
    ],
    relatedToolIds: ['image-to-text', 'pdf-to-word', 'extract-pdf-text'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'image-to-text': {
    steps: [
      'Select Choose an image, or select Try a sample image.',
      'Select Recognize text. The first run loads the OCR engine, about 7 MB, from this site.',
      'Check the text, then select Copy text or Download text.',
    ],
    questions: [
      {
        question: 'Can it read text in a screenshot or photo?',
        answer:
          'Yes, if the text is printed and reasonably sharp. Crop to the text and straighten the photo for the best result. Handwriting is not supported.',
      },
      {
        question: 'Is the image uploaded?',
        answer: 'No. Recognition runs in a worker inside this browser tab.',
      },
    ],
    relatedToolIds: ['ocr-pdf', 'image-crop', 'image-compress'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'audio-trimmer': {
    steps: [
      'Select Choose an audio file, or select Try a sample audio file.',
      'Enter the Start and End times in seconds.',
      'Select Trim audio, play the result, then select Download WAV.',
    ],
    questions: [
      {
        question: 'Which formats can I trim?',
        answer:
          'Any format this browser can play, usually MP3, WAV, OGG and M4A. The trimmed clip is saved as a WAV file.',
      },
      {
        question: 'Is my recording uploaded?',
        answer: 'No. The audio is decoded and cut inside this browser tab.',
      },
    ],
    relatedToolIds: ['audio-fade', 'audio-joiner', 'remove-silence'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  'dtmf-generator': {
    steps: [
      'Type the keys to dial, using 0 to 9, *, # and A to D.',
      'Select Generate tones.',
      'Play the result, then select Download WAV.',
    ],
    relatedToolIds: ['tone-generator', 'frequency-sweep', 'binaural-beats'],
    networkEvidence: 'e2e/document-media-tools.spec.ts',
  },
  stopwatch: {
    steps: [
      'Select Start.',
      'Select Lap to record a split without stopping.',
      'Select Stop, then Resume or Reset.',
    ],
    questions: [
      {
        question: 'Does the stopwatch keep running in a background tab?',
        answer:
          'Yes. It measures from the moment you select Start, so the reading is right when you come back, even if the display updated less often while the tab was hidden.',
      },
    ],
    relatedToolIds: ['timer', 'pomodoro-timer', 'world-clock'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
  },
  timer: {
    steps: [
      'Enter the minutes. Decimals work: 0.5 is 30 seconds.',
      'Select Start. The tab title shows the time left.',
      'A tone plays when time is up. Select Pause or Reset at any time.',
    ],
    questions: [
      {
        question: 'Will the alarm sound if I switch tabs?',
        answer:
          'Usually, but browsers slow timers in background tabs, so the tone can arrive a little late. Keep the tab open and your device unmuted.',
      },
    ],
    relatedToolIds: ['pomodoro-timer', 'stopwatch', 'countdown-timer'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
  },
  'pomodoro-timer': {
    steps: [
      'Set the focus and break lengths. 25 and 5 minutes are the classic Pomodoro choice.',
      'Select Start.',
      'A tone marks each change between focus and break; the round number counts your sessions.',
    ],
    relatedToolIds: ['timer', 'stopwatch', 'metronome'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
  },
  'world-clock': {
    steps: [
      'See your own time zone first, then the default cities.',
      'Type a time zone such as Europe/Paris and select Add.',
      'Select Remove next to any zone you do not need.',
    ],
    questions: [
      {
        question: 'Does it handle daylight saving time?',
        answer:
          'Yes. Offsets come from the time zone database built into your browser, which includes daylight saving rules.',
      },
    ],
    relatedToolIds: ['timestamp-converter', 'countdown-timer', 'stopwatch'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
  },
  'countdown-timer': {
    steps: [
      'Pick the date and time.',
      'Add an event name if you like.',
      'Watch the days, hours, minutes and seconds count down, or count up once the date has passed.',
    ],
    relatedToolIds: ['date-difference', 'timer', 'world-clock'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
  },
  metronome: {
    steps: [
      'Set the tempo in beats per minute, or drag the slider.',
      'Choose the beats per bar. The first beat is accented.',
      'Select Start, and Stop when you are done.',
    ],
    relatedToolIds: ['tone-generator', 'pomodoro-timer', 'stopwatch'],
    networkEvidence: 'e2e/clock-tools.spec.ts',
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
  const fileTool = ['pdf', 'images', 'files', 'media'].includes(tool.category);
  // PDF to JPG and PNG reuse the PDF to images renderer, whatever pack the registry row names.
  const rendersPages =
    tool.requiredPack === 'pdf-studio' || ['pdf-to-jpg', 'pdf-to-png'].includes(tool.id);
  const engine =
    tool.engineId === 'tesseract'
      ? `The OCR engine, Tesseract.js with its English model, downloads from this site the first time and runs in a worker inside this browser tab.${tool.category === 'pdf' ? ' PDFium draws each page for it.' : ''}`
      : tool.id === 'fill-pdf-form'
        ? 'Your form is read and filled by pdf-lib inside this browser tab.'
        : tool.category === 'media'
          ? "Your media is decoded by this browser's own audio and video engine, and edited by code inside this tab."
          : rendersPages
            ? 'The PDF Studio pack, built on PDFium, downloads from this site when needed. It reads your file in this browser.'
            : tool.category === 'images'
              ? "Your image is decoded and redrawn by this browser's own image engine, inside this tab."
              : tool.category === 'pdf'
                ? 'Your file is processed by pdf-lib in a worker inside this browser tab.'
                : fileTool
                  ? 'Your file is processed by code running inside this browser tab.'
                  : 'What you enter is processed by code running inside this browser tab.';
  const data = fileTool ? 'The file, its name and its contents are' : 'What you enter is';
  return `${engine} This page's code and assets come from this site. ${data} not sent to Kitolune or anyone else, and a browser test for this tool fails if a run makes a cross-origin or non-GET request.`;
}
