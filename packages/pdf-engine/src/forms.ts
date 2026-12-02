import {
  PDFCheckBox,
  PDFDocument,
  PDFDropdown,
  PDFOptionList,
  PDFRadioGroup,
  PDFTextField,
} from 'pdf-lib';

export type FormField =
  | { name: string; kind: 'text'; value: string; multiline: boolean; maxLength?: number }
  | { name: string; kind: 'checkbox'; value: boolean }
  | { name: string; kind: 'choice'; value: string; options: string[] };

export type FormValues = Record<string, string | boolean>;

export const FORM_FILE_LIMIT = 32 * 1024 * 1024;

async function open(bytes: Uint8Array): Promise<PDFDocument> {
  if (bytes.byteLength > FORM_FILE_LIMIT) throw new Error('Choose a PDF up to 32 MiB.');
  try {
    // Encrypted PDFs throw here; they are refused rather than bypassed.
    return await PDFDocument.load(bytes, { updateMetadata: false });
  } catch {
    throw new Error('This PDF could not be opened. It may be encrypted or damaged.');
  }
}

export async function readFormFields(bytes: Uint8Array): Promise<FormField[]> {
  const form = (await open(bytes)).getForm();
  const fields: FormField[] = [];
  for (const field of form.getFields()) {
    const name = field.getName();
    if (field instanceof PDFTextField)
      fields.push({
        name,
        kind: 'text',
        value: field.getText() ?? '',
        multiline: field.isMultiline(),
        ...(field.getMaxLength() !== undefined ? { maxLength: field.getMaxLength()! } : {}),
      });
    else if (field instanceof PDFCheckBox)
      fields.push({ name, kind: 'checkbox', value: field.isChecked() });
    else if (field instanceof PDFRadioGroup)
      fields.push({
        name,
        kind: 'choice',
        value: field.getSelected() ?? '',
        options: field.getOptions(),
      });
    else if (field instanceof PDFDropdown || field instanceof PDFOptionList)
      fields.push({
        name,
        kind: 'choice',
        value: field.getSelected()[0] ?? '',
        options: field.getOptions(),
      });
  }
  return fields;
}

export async function fillForm(
  bytes: Uint8Array,
  values: FormValues,
  flatten: boolean,
): Promise<Uint8Array> {
  const pdf = await open(bytes);
  const form = pdf.getForm();
  for (const [name, value] of Object.entries(values)) {
    const field = form.getFieldMaybe(name);
    if (!field) continue;
    if (field instanceof PDFTextField) {
      const text = String(value);
      const max = field.getMaxLength();
      field.setText(max !== undefined ? text.slice(0, max) : text);
    } else if (field instanceof PDFCheckBox) {
      if (value === true) field.check();
      else field.uncheck();
    } else if (
      field instanceof PDFRadioGroup ||
      field instanceof PDFDropdown ||
      field instanceof PDFOptionList
    ) {
      if (value && field.getOptions().includes(String(value))) field.select(String(value));
      else if (!value && !(field instanceof PDFRadioGroup)) field.clear();
    }
  }
  if (flatten) form.flatten();
  return pdf.save();
}
