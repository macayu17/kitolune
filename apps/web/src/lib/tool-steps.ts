import type { ToolDefinition } from '@kitolune/tool-registry';
import { businessDocumentKinds } from '@kitolune/processing-core/business-documents';
import { converterFor } from '@kitolune/tool-registry/unit-converters';
import { mediaActions } from './media-actions';

const list = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;

/**
 * Steps for tools without a written guide, read from the same facts ToolBody uses to pick the
 * interface: the button names and field labels here are the ones on the page.
 */
export function defaultToolSteps(tool: ToolDefinition): string[] {
  const { id, category } = tool;
  if (Object.hasOwn(businessDocumentKinds, id) || id === 'invoice-pdf')
    return [
      'Fill in the document details, both parties and the line items.',
      'Check the Live layout as you go.',
      'Select Generate PDF, then Download PDF.',
      'Optionally select Save project to keep a copy you can open later.',
    ];
  if (['qr-code-generator', 'vcard-qr', 'barcode-generator'].includes(id))
    return [
      'Fill in the content for the code.',
      'Select the generate button.',
      'Select Download SVG or Download PNG.',
    ];
  const kit: Record<string, string[]> = {
    'scans-to-pdf': [
      'Select Choose page photos and pick the photos of your pages, or take them with your phone camera.',
      'Put the pages in order with the arrows, and remove any you do not want.',
      'Type the size limit your portal allows, then select Make PDF.',
      'Check every page in the preview and the size, then select Download PDF.',
    ],
    'pdf-size-limit': [
      'Select Choose a PDF and pick the file the portal refused.',
      'Type the size limit, such as 2 MB.',
      'Select Make it fit.',
      'Check the pages and the new size, then select Download PDF.',
    ],
    'slides-to-notes': [
      'Export your slides as PDF, then select Choose slides (PDF).',
      'Edit the notes: each slide becomes a heading with its text as bullet points.',
      'Select Make notes PDF, check the pages, then download the PDF or the text file.',
    ],
    'exam-photo-resizer': [
      'Select Choose a photo or signature.',
      'Pick the upload rule from your form, or choose Custom and type its pixel size and KB range.',
      'Check the result and its size, then select Download JPEG.',
    ],
  };
  if (kit[id]) return kit[id]!;
  if (id === 'screenshot-studio')
    return [
      'Choose a screenshot.',
      'Adjust the frame, background and spacing.',
      'Select Prepare export, then download the image.',
    ];
  if (id === 'pdf-studio')
    return [
      'Select Open a PDF in Studio and pick a file.',
      'Pick a tool: highlight, draw or sign, add text, a note, a shape or an image.',
      'Choose Download PDF to save a copy with your edits.',
    ];
  if (converterFor(id))
    return [
      'Type the Value.',
      'Pick the From and To units.',
      'Read the result, or select Copy result.',
    ];
  if (tool.route?.startsWith('/ai/'))
    return [
      'Select Download local AI tools. The model is saved on this device for later use.',
      'Enter your text or choose your files.',
      'Run the tool and read the result.',
    ];
  if (id === 'image-to-text' || id === 'ocr-pdf')
    return [
      id === 'ocr-pdf'
        ? 'Choose a scanned PDF, or select Try a sample PDF.'
        : 'Choose a photo or screenshot, or select Try a sample image.',
      'Select Recognize text. The first run loads the OCR engine, about 7 MB, from this site.',
      'Check the text, then select Copy text or Download text.',
    ];
  if (id === 'fill-pdf-form')
    return [
      'Choose a PDF form, or select Try a sample PDF.',
      'Fill in the fields shown. Tick Flatten to make the answers permanent.',
      'Select Save filled PDF, then Download filled PDF.',
    ];
  const sources: Record<string, string> = {
    'markdown-to-pdf': 'Markdown',
    'html-to-pdf': 'HTML',
    'csv-to-pdf': 'CSV',
  };
  if (sources[id])
    return [
      `Paste ${sources[id]}, open a ${sources[id]} file, or select Try an example.`,
      'Check the letter page preview.',
      'Select Create PDF, then Download text PDF.',
    ];
  const exports: Record<string, string> = {
    'pdf-to-word': 'Download Word document',
    'pdf-to-html': 'Download HTML',
    'pdf-to-markdown': 'Download Markdown',
    'local-pdf-summary': 'Download summary',
  };
  if (exports[id])
    return [
      'Choose a PDF, or select Try a sample PDF. Its text is read straight away.',
      id === 'local-pdf-summary'
        ? 'Read the key sentences, and choose how many you want.'
        : 'Check the preview of the text.',
      `Select ${exports[id]}.`,
    ];
  if (mediaActions[id]) {
    const generator = /tone|sweep|binaural|dtmf/.test(id);
    return [
      generator
        ? 'Set the values, or keep the defaults.'
        : id === 'audio-joiner'
          ? 'Choose two or more audio files, in the order to join them.'
          : `Choose ${id.startsWith('video') || id === 'extract-audio' ? 'a video' : 'an audio file'}, or select Try a sample.`,
      `Select ${mediaActions[id]}.`,
      /inspector/.test(id)
        ? 'Read the details shown.'
        : /waveform|frames/.test(id)
          ? 'Check the image, then select Download PNG.'
          : id === 'video-thumbnails'
            ? 'Check the thumbnails, then select Download ZIP.'
            : 'Play the result, then select Download WAV.',
    ];
  }
  if (category === 'images') {
    const many = id.startsWith('batch-');
    return [
      many ? 'Select Choose images and pick one or more.' : 'Select Choose an image.',
      'The result appears in the preview. After changing a setting, select Update preview.',
      many ? 'Download each image, or the ZIP with all of them.' : 'Select Download.',
    ];
  }
  if (category === 'files')
    return [
      'Choose your file or files.',
      'Check the result on the page.',
      'Download it when a download is offered.',
    ];
  if (category === 'pdf')
    return [
      'Select Choose a PDF, or drop one on the page.',
      'Set any options shown. Some tools start as soon as the file is chosen.',
      'Check the result on the page, and download it when a download is offered.',
    ];
  const fields = tool.parameters ?? [{ key: 'text', label: 'Input', kind: 'textarea' as const }];
  const calculation = id !== 'utm-builder' && (category === 'utilities' || category === 'business');
  const action = id === 'utm-builder' ? 'Build link' : calculation ? 'Calculate' : 'Run tool';
  const typed = fields.filter((field) => field.kind !== 'select').map((field) => field.label);
  const chosen = fields.filter((field) => field.kind === 'select').map((field) => field.label);
  return [
    ...(typed.length === 1 && typed[0] === 'Input'
      ? ['Type or paste your text in Input.']
      : typed.length
        ? [`Fill in ${list(typed)}.`]
        : []),
    ...(chosen.length ? [`Choose ${list(chosen)}.`] : []),
    `Select ${action}.`,
    'Read the result, or select Download result to save it.',
  ];
}
