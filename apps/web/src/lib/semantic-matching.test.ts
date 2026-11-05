import { describe, it, expect } from 'vitest';
import { sourcePassages, semanticSimilarity } from './semantic-matching';
describe('source-grounded semantic matching', () => {
  it('keeps exact source offsets and page citations across long text and Unicode', () => {
    const text = 'Élodie reads the original source.\r\n'.repeat(80);
    const chunks = sourcePassages([{ page: 4, text }]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.map((chunk) => chunk.text).join('')).toBe(text);
    for (const chunk of chunks) {
      expect(chunk.page).toBe(4);
      expect(text.slice(chunk.start, chunk.end)).toBe(chunk.text);
      expect(chunk.text.length).toBeLessThanOrEqual(800);
    }
  });
  it('refuses empty and oversized sources rather than silently indexing only part', () => {
    expect(() => sourcePassages([{ text: ' \n' }])).toThrow('No text');
    expect(() => sourcePassages([{ text: 'x'.repeat(64001) }])).toThrow('64,000');
  });
  it('compares normalized vectors symmetrically and rejects corrupt model output', () => {
    const a = Array(384).fill(0);
    a[0] = 1;
    const b = Array(384).fill(0);
    b[1] = 1;
    expect(semanticSimilarity(a, a)).toBe(1);
    expect(semanticSimilarity(a, b)).toBe(0);
    expect(semanticSimilarity(b, a)).toBe(0);
    expect(() => semanticSimilarity([1], b)).toThrow('Invalid');
    b[10] = NaN;
    expect(() => semanticSimilarity(a, b)).toThrow('Invalid');
  });
});
