import { describe, expect, it } from 'vitest';
import { JobError } from './errors';
import { createMergeRunner, type WorkerLike, type WorkerMessageEvent } from './runner';

class ScriptedWorker implements WorkerLike {
  terminated = false;
  listener: ((event: WorkerMessageEvent) => void) | undefined;
  inbound: unknown[] = [];
  readonly ready: Promise<void>;
  private open!: () => void;

  constructor(private readonly respond: (message: { type: string; jobId: string }) => void) {
    this.ready = new Promise((resolve) => {
      this.open = resolve;
    });
  }

  postMessage(message: unknown): void {
    this.inbound.push(message);
    const record = message as { type?: string; jobId?: string };
    if (record.type === 'cancel') return;
    this.open();
    queueMicrotask(() => {
      if (this.terminated || !this.listener || !record.jobId || !record.type) return;
      this.respond.call(this, { type: record.type, jobId: record.jobId });
    });
  }

  addEventListener(
    type: 'message' | 'error' | 'messageerror',
    listener: (event: WorkerMessageEvent) => void,
  ): void {
    if (type === 'message') this.listener = listener;
  }

  removeEventListener(): void {
    this.listener = undefined;
  }

  terminate(): void {
    this.terminated = true;
  }
}

function pdfFile(): File {
  return new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], 'local.pdf', {
    type: 'application/pdf',
  });
}

describe('merge runner', () => {
  it('cancels a split, then accepts a fresh bounded ZIP result with the exact requested options', async () => {
    const first = new ScriptedWorker(() => undefined);
    const next = new ScriptedWorker(function (this: ScriptedWorker, message) {
      this.listener?.({
        data: {
          type: 'split-result',
          jobId: message.jobId,
          buffer: new Uint8Array([80, 75, 3, 4]).buffer,
          pageCount: 2,
          outputCount: 2,
          mime: 'application/zip',
        },
      });
    });
    let calls = 0;
    const runner = createMergeRunner(() => (calls++ === 0 ? first : next));
    const controller = new AbortController();
    const pending = runner.split(
      pdfFile(),
      { mode: 'pages' },
      { signal: controller.signal, onProgress() {} },
    );
    await first.ready;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    expect(first.terminated).toBe(true);
    const output = await runner.split(
      pdfFile(),
      { mode: 'every', every: 1 },
      { signal: new AbortController().signal, onProgress() {} },
    );
    expect(next.inbound[0]).toMatchObject({ type: 'split', options: { mode: 'every', every: 1 } });
    expect(output.mime).toBe('application/zip');
    expect(output.suggestedName).toBe('kitolune-split.zip');
    expect(next.terminated).toBe(true);
    output.revoke();
    runner.dispose();
  });
  it('settles cancellation while a file read is pending and never posts its bytes', async () => {
    const worker = new ScriptedWorker(() => undefined);
    let finishRead!: (value: ArrayBuffer) => void;
    let started!: () => void;
    const reading = new Promise<void>((resolve) => {
      started = resolve;
    });
    const file = pdfFile();
    file.arrayBuffer = () => {
      started();
      return new Promise((resolve) => {
        finishRead = resolve;
      });
    };
    const runner = createMergeRunner(() => worker);
    const controller = new AbortController();
    const pending = runner.merge([file, file], {
      signal: controller.signal,
      onProgress: () => undefined,
    });
    await reading;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    finishRead(new ArrayBuffer(5));
    await Promise.resolve();
    expect(worker.terminated).toBe(true);
    expect(worker.inbound).toEqual([]);
  });

  it('settles a pending job when its session is disposed', async () => {
    const worker = new ScriptedWorker(() => undefined);
    const runner = createMergeRunner(() => worker);
    const pending = runner.inspect([pdfFile()], new AbortController().signal);
    await worker.ready;
    runner.dispose();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    expect(worker.terminated).toBe(true);
    await expect(runner.inspect([pdfFile()], new AbortController().signal)).rejects.toMatchObject({
      code: 'cancelled',
    });
  });

  it('returns a revocable local result from the worker', async () => {
    const worker = new ScriptedWorker(function (this: ScriptedWorker, message) {
      this.listener?.({
        data: {
          type: 'progress',
          jobId: message.jobId,
          phase: 'processing',
          completed: 1,
          total: 2,
        },
      });
      const buffer = new Uint8Array([0x25, 0x50, 0x44, 0x46]).buffer;
      this.listener?.({ data: { type: 'result', jobId: message.jobId, buffer, pageCount: 2 } });
    });
    const urls: string[] = [];
    const original = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:runner-test';
    URL.revokeObjectURL = (url) => urls.push(url);
    try {
      const runner = createMergeRunner(() => worker);
      const phases: string[] = [];
      const result = await runner.merge([pdfFile(), pdfFile()], {
        signal: new AbortController().signal,
        onProgress(update) {
          phases.push(update.phase);
        },
      });
      expect(result.pageCount).toBe(2);
      expect(result.suggestedName).toBe('kitolune-merged.pdf');
      expect(phases).toContain('done');
      result.revoke();
      expect(urls).toEqual(['blob:runner-test']);
      runner.dispose();
    } finally {
      URL.createObjectURL = original;
      URL.revokeObjectURL = revoke;
    }
  });

  it('terminates the worker when the caller cancels and then accepts another job', async () => {
    const first = new ScriptedWorker(() => undefined);
    let created = 0;
    const runner = createMergeRunner(() => {
      created += 1;
      if (created === 1) return first;
      return new ScriptedWorker(function (this: ScriptedWorker, message) {
        const buffer = new Uint8Array([0x25]).buffer;
        this.listener?.({ data: { type: 'result', jobId: message.jobId, buffer, pageCount: 1 } });
      });
    });
    const controller = new AbortController();
    const pending = runner.merge([pdfFile()], {
      signal: controller.signal,
      onProgress() {},
    });
    await first.ready;
    controller.abort();
    await expect(pending).rejects.toMatchObject({ code: 'cancelled' });
    expect(first.terminated).toBe(true);
    const original = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:after-cancel';
    URL.revokeObjectURL = () => undefined;
    try {
      const result = await runner.merge([pdfFile()], {
        signal: new AbortController().signal,
        onProgress() {},
      });
      expect(result.pageCount).toBe(1);
      result.revoke();
    } finally {
      URL.createObjectURL = original;
      URL.revokeObjectURL = revoke;
    }
  });

  it('returns a named local PDF for a clockwise rotation', async () => {
    const worker = new ScriptedWorker(function (this: ScriptedWorker, message) {
      const buffer = new Uint8Array([0x25, 0x50, 0x44, 0x46]).buffer;
      this.listener?.({ data: { type: 'result', jobId: message.jobId, buffer, pageCount: 3 } });
    });
    const original = URL.createObjectURL;
    const revoke = URL.revokeObjectURL;
    URL.createObjectURL = () => 'blob:rotated';
    URL.revokeObjectURL = () => undefined;
    try {
      const runner = createMergeRunner(() => worker);
      const output = await runner.rotate(
        pdfFile(),
        { degrees: 90, pages: '2' },
        { signal: new AbortController().signal, onProgress() {} },
      );
      expect(worker.inbound[0]).toMatchObject({
        type: 'rotate',
        options: { degrees: 90, pages: '2' },
      });
      expect(output.suggestedName).toBe('kitolune-rotated.pdf');
      expect(output.pageCount).toBe(3);
      output.revoke();
      runner.dispose();
    } finally {
      URL.createObjectURL = original;
      URL.revokeObjectURL = revoke;
    }
  });

  it('rejects a malformed worker payload without keeping the job locked', async () => {
    const worker = new ScriptedWorker(function (this: ScriptedWorker, message) {
      this.listener?.({
        data: { type: 'result', jobId: message.jobId, text: 'KITOLUNE_SENTINEL' },
      });
    });
    const runner = createMergeRunner(() => worker);
    await expect(
      runner.merge([pdfFile()], { signal: new AbortController().signal, onProgress() {} }),
    ).rejects.toBeInstanceOf(JobError);
  });
});
