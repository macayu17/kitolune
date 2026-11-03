import { describe, expect, it, vi } from 'vitest';
import type { WorkerLike, WorkerMessageEvent } from './runner';
import { runStringJob } from './string-runner';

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
const request = { id: 'csv-to-json', values: { text: 'a\n1' } };

describe('private string jobs', () => {
  it('returns a validated result and releases the worker and listeners', async () => {
    const fake = fakeWorker();
    const promise = runStringJob(async () => fake.worker, request, new AbortController().signal);
    await Promise.resolve();
    fake.send({ result: '[{"a":"1"}]' });
    expect(await promise).toBe('[{"a":"1"}]');
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
    expect([...fake.listeners.values()].every((set) => set.size === 0)).toBe(true);
  });
  it.each([null, {}, { result: 1 }, { result: 'x'.repeat(4_194_305) }, { error: 'Bad input.' }])(
    'rejects invalid output or worker errors',
    async (data) => {
      const fake = fakeWorker();
      const promise = runStringJob(async () => fake.worker, request, new AbortController().signal);
      const rejection = expect(promise).rejects.toThrow();
      await Promise.resolve();
      fake.send(data);
      await rejection;
      expect(fake.worker.terminate).toHaveBeenCalledOnce();
    },
  );
  it('terminates an expensive operation when cancelled', async () => {
    const fake = fakeWorker();
    const controller = new AbortController();
    const promise = runStringJob(async () => fake.worker, request, controller.signal);
    const rejection = expect(promise).rejects.toMatchObject({ code: 'cancelled' });
    await Promise.resolve();
    controller.abort();
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });
  it('bounds runaway work with a timeout', async () => {
    vi.useFakeTimers();
    try {
      const fake = fakeWorker();
      const promise = runStringJob(async () => fake.worker, request, new AbortController().signal);
      const rejection = expect(promise).rejects.toThrow(/15 seconds/);
      await vi.advanceTimersByTimeAsync(15_000);
      await rejection;
      expect(fake.worker.terminate).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
  it('refuses an oversized request before loading an engine', async () => {
    const factory = vi.fn();
    await expect(
      runStringJob(
        factory,
        { ...request, values: { text: 'a'.repeat(1_048_577) } },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/limit/);
    expect(factory).not.toHaveBeenCalled();
  });
});
