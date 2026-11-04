import { describe, expect, it } from 'vitest';
import { identifyFile, suggestedToolIds, validateIntake } from './file-discovery';

describe('universal file discovery', () => {
  it('uses headers rather than trusting a filename or MIME type', async () => {
    expect(await identifyFile(new File(['%PDF-1.7\n'], 'photo.png', { type: 'image/png' }))).toBe(
      'PDF',
    );
    expect(
      await identifyFile(new File(['ordinary text'], 'document.pdf', { type: 'application/pdf' })),
    ).toBe('Unknown');
    expect(
      await identifyFile(new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'file.bin')),
    ).toBe('PNG');
    expect(await identifyFile(new File([new Uint8Array([0, 18, 99])], 'file.txt'))).toBe('Unknown');
  });
  it('recognizes data and inert SVG text without evaluating it', async () => {
    expect(await identifyFile(new File(['{"name":"Ada"}'], 'sample.json'))).toBe('JSON');
    expect(await identifyFile(new File(['name,quantity\nAda,2'], 'sample.csv'))).toBe('CSV');
    expect(
      await identifyFile(new File(['<?xml version="1.0"?><svg onload="bad()"/>'], 'image.svg')),
    ).toBe('SVG');
    expect(await identifyFile(new File(['notes'], 'notes.txt'))).toBe('Text');
  });
  it('suggests only operations that accept the whole selection', () => {
    expect(suggestedToolIds(['PDF', 'PDF'])).toEqual(['merge-pdf', 'workflow-builder']);
    expect(suggestedToolIds(['PDF'])).toContain('workflow-builder');
    expect(suggestedToolIds(['PNG', 'JPEG'])).toContain('images-to-pdf');
    expect(suggestedToolIds(['PNG', 'SVG'])).not.toContain('images-to-pdf');
    expect(suggestedToolIds(['PDF', 'PNG'])).toEqual(['file-size-analyzer']);
    expect(suggestedToolIds(['Unknown'])).not.toContain('split-pdf');
    expect(suggestedToolIds([])).toEqual([]);
  });
  it('refuses empty, oversized and excessive selections before reading contents', () => {
    expect(() => validateIntake([])).toThrow('at least one');
    expect(() => validateIntake([new File([], 'empty')])).toThrow('empty');
    expect(() => validateIntake(Array.from({ length: 21 }, () => new File(['a'], 'a')))).toThrow(
      '20',
    );
    expect(() => validateIntake([{ size: 33 * 1024 * 1024 } as File])).toThrow('32 MiB');
    expect(() =>
      validateIntake(Array.from({ length: 3 }, () => ({ size: 32 * 1024 * 1024 }) as File)),
    ).toThrow('64 MiB');
  });
});
