import { describe, expect, it } from 'vitest';
import { jobMessageSchema, parseWorkerOutbound } from './protocol';

describe('job protocol', () => {
  it('accepts bounded split output and refuses impossible counts or a mismatched download type', () => {
    const output = {
      type: 'split-result',
      jobId: 'split',
      buffer: new ArrayBuffer(16),
      pageCount: 4,
      outputCount: 2,
      mime: 'application/zip',
    };
    expect(parseWorkerOutbound(output)).toEqual(output);
    for (const fields of [
      { outputCount: 0 },
      { outputCount: 101 },
      { outputCount: 5 },
      { mime: 'application/pdf' },
      { buffer: new ArrayBuffer(0) },
    ])
      expect(parseWorkerOutbound({ ...output, ...fields })).toBeNull();
  });
  it('accepts a progress message and rejects document text stuffed into an error', () => {
    expect(
      jobMessageSchema.safeParse({
        kind: 'progress',
        jobId: 'job-1',
        phase: 'processing',
        completed: 1,
        total: 2,
      }).success,
    ).toBe(true);

    const leaked = jobMessageSchema.safeParse({
      kind: 'error',
      jobId: 'job-1',
      code: 'invalid-input',
      safeMessage: `KITOLUNE_SENTINEL ${'x'.repeat(400)}`,
    });
    expect(leaked.success).toBe(false);
  });

  it('drops a worker payload that is not one of the known messages', () => {
    expect(
      parseWorkerOutbound({
        type: 'result',
        jobId: 'job-1',
        buffer: new ArrayBuffer(8),
        pageCount: 1,
      }),
    ).toEqual({
      type: 'result',
      jobId: 'job-1',
      buffer: expect.any(ArrayBuffer),
      pageCount: 1,
    });
    expect(
      parseWorkerOutbound({ type: 'result', jobId: 'job-1', pageCount: 1, text: 'secret' }),
    ).toBeNull();
    expect(
      parseWorkerOutbound({
        type: 'result',
        jobId: 'job-1',
        buffer: new ArrayBuffer(0),
        pageCount: 1,
      }),
    ).toBeNull();
    expect(
      parseWorkerOutbound({
        type: 'progress',
        jobId: 'job-1',
        phase: 'processing',
        completed: NaN,
        total: 2,
      }),
    ).toBeNull();
  });
});
