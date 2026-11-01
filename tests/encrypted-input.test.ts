import { describe, expect, it } from 'vitest';
import { createQpdf } from '@mssio/qpdf-wasm';
import { createTextPdf } from '../packages/testing-fixtures/src';
import { inspectPdf, mergePdfDocuments } from '../packages/pdf-engine/src';

describe('real encrypted input', () => {
  it('refuses an actual AES-256 PDF made by an independent engine', async () => {
    const plain = await createTextPdf(['SYNTHETIC-ENCRYPTION-BOUNDARY']);
    const qpdf = await createQpdf({ inline: true });
    try {
      const { output } = await qpdf.encrypt(plain.slice(), {
        userPassword: 'fixture-user',
        ownerPassword: 'fixture-owner',
        bits: 256,
      });
      await expect(inspectPdf(output.slice())).rejects.toMatchObject({ code: 'encrypted' });
      await expect(mergePdfDocuments([plain, output.slice()])).rejects.toMatchObject({
        code: 'encrypted',
      });
    } finally {
      qpdf.terminate();
    }
  });
});
