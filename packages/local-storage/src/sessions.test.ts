import { expect, it } from 'vitest';
import {
  assertLocalSession,
  restoreLocalSession,
  serializeLocalSession,
  type LocalSession,
} from './sessions';

it('validates local session boundaries before writing or restoring', () => {
  const valid: LocalSession = {
    id: 'session-1',
    createdAt: Date.now(),
    route: '/pdf/split/',
    files: [new File(['%PDF-1.7'], 'sample.pdf')],
  };
  expect(() => assertLocalSession(valid)).not.toThrow();
  expect(() => assertLocalSession({ ...valid, files: [] })).toThrow();
  expect(() => assertLocalSession({ ...valid, route: 'https://remote.example/' })).toThrow();
  expect(() => assertLocalSession({ ...valid, createdAt: NaN })).toThrow();
  expect(() =>
    assertLocalSession({ ...valid, files: Array.from({ length: 21 }, () => valid.files[0]!) }),
  ).toThrow();
});

it('stores original file bytes and metadata without relying on IndexedDB Blob support', async () => {
  const file = new File([new Uint8Array([0, 255, 13, 10])], 'original.pdf', {
    type: 'application/pdf',
    lastModified: 123456,
  });
  const original: LocalSession = {
    id: 'bytes-test',
    createdAt: 100,
    route: '/pdf/merge/',
    files: [file],
  };
  const stored = await serializeLocalSession(original);
  expect(stored.encoding).toBe('bytes-v1');
  expect(stored.files[0]!.bytes).toBeInstanceOf(ArrayBuffer);
  const restored = restoreLocalSession(structuredClone(stored));
  expect(restored.files[0]).not.toBe(file);
  expect(restored.files[0]!.name).toBe(file.name);
  expect(restored.files[0]!.type).toBe(file.type);
  expect(restored.files[0]!.lastModified).toBe(file.lastModified);
  expect(new Uint8Array(await restored.files[0]!.arrayBuffer())).toEqual(
    new Uint8Array([0, 255, 13, 10]),
  );
  expect(restoreLocalSession(original)).toBe(original);
  expect(() => restoreLocalSession({ ...stored, encoding: 'future' } as never)).toThrow(
    'unsupported',
  );
  expect(() =>
    restoreLocalSession({ ...stored, files: [{ ...stored.files[0]!, bytes: new ArrayBuffer(0) }] }),
  ).toThrow('invalid file');
  expect(() =>
    restoreLocalSession({
      ...stored,
      files: [{ ...stored.files[0]!, bytes: new ArrayBuffer(33 * 1024 * 1024) }],
    }),
  ).toThrow('invalid file');
});
