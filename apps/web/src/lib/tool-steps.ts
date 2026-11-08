import type { ToolDefinition } from '@kitolune/tool-registry';
import { businessDocumentKinds } from '@kitolune/processing-core/business-documents';
import { converterFor } from '@kitolune/tool-registry/unit-converters';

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
  if (id === 'screenshot-studio')
    return [
      'Choose a screenshot.',
      'Adjust the frame, background and spacing.',
      'Select Prepare export, then download the image.',
    ];
  if (id === 'pdf-studio')
    return [
      'Select Open a PDF in Studio and pick a file.',
      'Scroll, zoom and search the pages.',
      'Close the file when you are done. Nothing is edited or saved.',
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
