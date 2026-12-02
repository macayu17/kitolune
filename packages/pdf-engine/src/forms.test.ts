import { readFileSync } from 'node:fs';
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { fillForm, readFormFields } from './forms';

const sample = new Uint8Array(
  readFileSync(new URL('../../../apps/web/public/samples/sample-form.pdf', import.meta.url)),
);

describe('PDF forms', () => {
  it('lists every field with its kind and options', async () => {
    const fields = await readFormFields(sample);
    expect(fields.map((field) => [field.name, field.kind])).toEqual([
      ['full_name', 'text'],
      ['email', 'text'],
      ['ticket_type', 'choice'],
      ['lunch', 'choice'],
      ['newsletter', 'checkbox'],
      ['notes', 'text'],
    ]);
    expect(fields.find((field) => field.name === 'lunch')).toMatchObject({
      options: ['Vegetarian', 'Vegan', 'None'],
    });
  });

  it('fills values that read back, and ignores unknown options', async () => {
    const filled = await fillForm(
      sample,
      {
        full_name: 'Ada Lovelace',
        ticket_type: 'VIP',
        lunch: 'Vegan',
        newsletter: true,
        email: 'x',
        notes: 'Line 1\nLine 2',
      },
      false,
    );
    const fields = await readFormFields(filled);
    const value = (name: string) => fields.find((field) => field.name === name)!.value;
    expect(value('full_name')).toBe('Ada Lovelace');
    expect(value('ticket_type')).toBe('VIP');
    expect(value('lunch')).toBe('Vegan');
    expect(value('newsletter')).toBe(true);
    const again = await readFormFields(await fillForm(filled, { ticket_type: 'Platinum' }, false));
    expect(again.find((field) => field.name === 'ticket_type')!.value).toBe('VIP');
  });

  it('flattens so no fields remain', async () => {
    const flat = await fillForm(sample, { full_name: 'Ada' }, true);
    expect((await PDFDocument.load(flat)).getForm().getFields()).toHaveLength(0);
  });

  it('refuses a file that is not a PDF', async () => {
    await expect(readFormFields(new TextEncoder().encode('hello'))).rejects.toThrow(
      /could not be opened/,
    );
  });
});
