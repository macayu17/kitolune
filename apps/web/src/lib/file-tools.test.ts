import { zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { acceptZipEntry, dataUri, duplicateGroups, readZip, uniqueZipName } from './file-tools';

describe('local file guards', () => {
  it('reads a normal ZIP and refuses a parent path or a huge declared size', () => {
    const archive = zipSync({ 'notes/hello.txt': new TextEncoder().encode('HELLO_ZIP') });
    expect(new TextDecoder().decode(readZip(archive)['notes/hello.txt']!)).toBe('HELLO_ZIP');

    expect(() =>
      acceptZipEntry(
        { name: '../secret.txt', originalSize: 4, compression: 0 },
        { entries: 0, total: 0 },
      ),
    ).toThrow(/path/i);
    expect(() =>
      acceptZipEntry(
        { name: 'big.bin', originalSize: 64 * 1024 * 1024 + 1, compression: 8 },
        { entries: 0, total: 0 },
      ),
    ).toThrow(/64 MiB/);
  });

  it('encodes a full data URI and refuses one that would be truncated', () => {
    const bytes = new Uint8Array([104, 105]);
    expect(dataUri(bytes, 'text/plain')).toBe('data:text/plain;base64,aGk=');
    expect(() => dataUri(new Uint8Array(256 * 1024 + 1), 'application/octet-stream')).toThrow(
      /256 KiB/,
    );
  });

  it('keeps both files when two ZIP names match', () => {
    const used = new Set<string>();
    const first = uniqueZipName('report.pdf', used);
    const second = uniqueZipName('report.pdf', used);
    const nested = uniqueZipName('notes/report.pdf', used);
    expect(first).toBe('report.pdf');
    expect(second).toBe('report (2).pdf');
    expect(nested).toBe('notes-report.pdf');
    const archive = zipSync({
      [first]: new TextEncoder().encode('ONE'),
      [second]: new TextEncoder().encode('TWO'),
    });
    const entries = readZip(archive);
    expect(new TextDecoder().decode(entries['report.pdf']!)).toBe('ONE');
    expect(new TextDecoder().decode(entries['report (2).pdf']!)).toBe('TWO');
    expect(Object.keys(entries)).toHaveLength(2);
  });

  it('groups files that share a hash', () => {
    expect(
      duplicateGroups([
        { name: 'a.txt', hash: 'abc' },
        { name: 'b.txt', hash: 'def' },
        { name: 'c.txt', hash: 'abc' },
      ]),
    ).toEqual([['a.txt', 'c.txt']]);
  });
});

describe('integrity checksums', () => {
  it('reads pasted checksums and picks the algorithm by length', async () => {
    const { parseExpectedDigest, digestHex } = await import('./file-tools');
    const sha256 = 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
    expect(parseExpectedDigest(`  ${sha256.toUpperCase()}  ubuntu.iso\n`)).toEqual({
      hex: sha256,
      algorithm: 'SHA-256',
    });
    expect(parseExpectedDigest('a9993e364706816aba3e25717850c26c9cd0d89d').algorithm).toBe('SHA-1');
    expect(() => parseExpectedDigest('abc123')).toThrow(/40, 64, 96 or 128/);
    expect(await digestHex('SHA-256', new TextEncoder().encode('abc').buffer as ArrayBuffer)).toBe(
      sha256,
    );
  });
});
