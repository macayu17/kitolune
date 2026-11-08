import { describe, expect, it, vi } from 'vitest';
import type { WorkerLike, WorkerMessageEvent } from '@kitolune/processing-core';
import { runImageJob } from './image-job';
import type { ImageRequest } from './image-render';

function fakeWorker() {
  const listeners = new Map<string, Set<(event: WorkerMessageEvent) => void>>();
  const worker: WorkerLike = {
    postMessage: vi.fn(),
    terminate: vi.fn(),
    addEventListener(type, callback) {
      const set = listeners.get(type) ?? new Set();
      set.add(callback);
      listeners.set(type, set);
    },
    removeEventListener(type, callback) {
      listeners.get(type)?.delete(callback);
    },
  };
  return {
    worker,
    send(data: unknown) {
      for (const callback of listeners.get('message') ?? []) callback({ data });
    },
    listeners,
  };
}

const request: ImageRequest = {
  kind: 'render',
  id: 'image-compress',
  files: [{ name: 'a.png', type: 'image/png', buffer: Uint8Array.from([1]).buffer }],
  options: {
    edge: 1200,
    brightness: 0,
    turn: 90,
    text: 'Draft',
    color: '#ffffff',
    straighten: 0,
    trim: 10,
    level: 245,
  },
};

describe('image jobs', () => {
  it('rejects unbounded screenshot thumbnail payloads', async () => {
    const fake = fakeWorker();
    const promise = runImageJob(async () => fake.worker, request, new AbortController().signal);
    const rejection = expect(promise).rejects.toThrow('Invalid screenshot thumbnail.');
    await Promise.resolve();
    fake.send({
      note: 'ready',
      shots: [],
      thumbnail: { name: 'thumb.png', type: 'image/png', buffer: new ArrayBuffer(129 * 1024) },
    });
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });
  it('rejects malformed analysis metadata and releases the worker', async () => {
    const fake = fakeWorker();
    const promise = runImageJob(async () => fake.worker, request, new AbortController().signal);
    const rejection = expect(promise).rejects.toThrow('Invalid screenshot analysis result.');
    await Promise.resolve();
    fake.send({
      note: 'ready',
      shots: [],
      analysis: {
        width: 100,
        height: 100,
        palette: ['https://example.com'],
        luminance: 50,
        transparency: 0,
      },
    });
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });
  it('returns a result and releases the worker', async () => {
    const fake = fakeWorker();
    const promise = runImageJob(async () => fake.worker, request, new AbortController().signal);
    await Promise.resolve();
    fake.send({ note: 'ready', shots: [] });
    await expect(promise).resolves.toEqual({ note: 'ready', shots: [], zip: undefined });
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });

  it('rejects a worker error and still releases the worker', async () => {
    const fake = fakeWorker();
    const promise = runImageJob(async () => fake.worker, request, new AbortController().signal);
    const rejection = expect(promise).rejects.toThrow(/Animated GIFs are refused/);
    await Promise.resolve();
    fake.send({ error: 'Animated GIFs are refused. GIF first frame keeps only the first frame.' });
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });

  it('terminates processing when cancelled', async () => {
    const fake = fakeWorker();
    const controller = new AbortController();
    const promise = runImageJob(async () => fake.worker, request, controller.signal);
    const rejection = expect(promise).rejects.toMatchObject({ code: 'cancelled' });
    await Promise.resolve();
    controller.abort();
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });

  it('stops a job that exceeds 30 seconds', async () => {
    vi.useFakeTimers();
    try {
      const fake = fakeWorker();
      const promise = runImageJob(async () => fake.worker, request, new AbortController().signal);
      const rejection = expect(promise).rejects.toThrow(/30 seconds/);
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(fake.worker.terminate).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });

  it('refuses too many files before loading the pack', async () => {
    const factory = vi.fn();
    const files = Array.from({ length: 21 }, () => request.files[0]!);
    await expect(
      runImageJob(factory, { ...request, files }, new AbortController().signal),
    ).rejects.toThrow(/20 images/);
    expect(factory).not.toHaveBeenCalled();
  });
});
