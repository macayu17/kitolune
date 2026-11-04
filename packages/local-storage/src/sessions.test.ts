import { expect, it } from 'vitest';
import { assertLocalSession, type LocalSession } from './sessions';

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
