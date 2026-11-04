import { describe, expect, it, vi } from 'vitest';
import { zipSync } from 'fflate';
import type { WorkerLike, WorkerMessageEvent } from '@kitolune/processing-core';
import { runArchiveJob } from './archive-job';
import { processArchive } from './archive-process';
import { parseArchiveRequest, type ArchiveRequest } from './archive-request';
import { readZip, FILE_READ_LIMIT, ZIP_EXPAND_LIMIT } from './file-tools';

const request: ArchiveRequest = { operation: 'create', files: [new File(['ONE'], 'report.pdf')] };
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
    listeners,
    send(data: unknown) {
      for (const callback of listeners.get('message') ?? []) callback({ data });
    },
  };
}

describe('archive processing', () => {
  it('keeps duplicate names and empty files through create and extract', async () => {
    const result = await processArchive({
      operation: 'create',
      files: [
        new File(['ONE'], 'report.pdf'),
        new File(['TWO'], 'report.pdf'),
        new File([], 'empty.txt'),
      ],
    });
    const entries = readZip(new Uint8Array(result.files[0]!.buffer));
    expect(new TextDecoder().decode(entries['report.pdf'])).toBe('ONE');
    expect(new TextDecoder().decode(entries['report (2).pdf'])).toBe('TWO');
    expect(entries['empty.txt']).toHaveLength(0);
    const extracted = await processArchive({
      operation: 'extract',
      files: [new File([result.files[0]!.buffer], 'a.zip')],
    });
    expect(
      extracted.files.map((file) => [file.name, new TextDecoder().decode(file.buffer)]),
    ).toEqual([
      ['report.pdf', 'ONE'],
      ['report (2).pdf', 'TWO'],
      ['empty.txt', ''],
    ]);
  });
  it('lists folders but downloads only files and preserves duplicate basenames', async () => {
    const archive = new File(
      [
        Uint8Array.from(
          zipSync({
            'one/': new Uint8Array(),
            'one/a.txt': new TextEncoder().encode('A'),
            'two/a.txt': new TextEncoder().encode('B'),
          }),
        ).buffer,
      ],
      'a.zip',
    );
    const listed = await processArchive({ operation: 'list', files: [archive] });
    expect(listed.files).toEqual([]);
    expect(listed.note).toContain('one/: 0 bytes');
    const extracted = await processArchive({ operation: 'extract', files: [archive] });
    expect(extracted.files.map((file) => file.name)).toEqual(['a.txt', 'a (2).txt']);
    expect(extracted.files.map((file) => new TextDecoder().decode(file.buffer))).toEqual([
      'A',
      'B',
    ]);
  });
  it('refuses traversal, corrupt ZIPs and unsupported requests', async () => {
    const bad = new File(
      [Uint8Array.from(zipSync({ '../bad.txt': new Uint8Array([1]) })).buffer],
      'a.zip',
    );
    await expect(processArchive({ operation: 'extract', files: [bad] })).rejects.toThrow(/path/);
    await expect(
      processArchive({ operation: 'extract', files: [new File(['garbage'], 'a.zip')] }),
    ).rejects.toThrow();
    expect(() => parseArchiveRequest({ ...request, operation: 'upload' })).toThrow(/operation/);
    expect(() => parseArchiveRequest({ ...request, files: [] })).toThrow(/1 and 20/);
    expect(() =>
      parseArchiveRequest({ ...request, files: Array(21).fill(request.files[0]) }),
    ).toThrow(/1 and 20/);
  });
  it('checks per-file and combined limits before loading an engine', async () => {
    const oversized = new File([], 'big');
    Object.defineProperty(oversized, 'size', { value: FILE_READ_LIMIT + 1 });
    const factory = vi.fn();
    await expect(
      runArchiveJob(factory, { ...request, files: [oversized] }, new AbortController().signal),
    ).rejects.toThrow(/32 MiB/);
    const medium = new File([], 'medium');
    Object.defineProperty(medium, 'size', { value: ZIP_EXPAND_LIMIT / 3 + 1 });
    await expect(
      runArchiveJob(
        factory,
        { ...request, files: [medium, medium, medium] },
        new AbortController().signal,
      ),
    ).rejects.toThrow(/64 MiB/);
    expect(factory).not.toHaveBeenCalled();
  });
});

describe('archive worker lifecycle', () => {
  it('returns the worker output and releases listeners and the worker', async () => {
    const fake = fakeWorker();
    const promise = runArchiveJob(async () => fake.worker, request, new AbortController().signal);
    await Promise.resolve();
    fake.send({
      note: 'ready',
      files: [{ name: 'a.zip', label: 'Download ZIP', buffer: new ArrayBuffer(1) }],
    });
    await expect(promise).resolves.toMatchObject({ note: 'ready' });
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
    expect([...fake.listeners.values()].every((set) => set.size === 0)).toBe(true);
  });
  it('terminates running processing on cancellation and ignores late messages', async () => {
    const fake = fakeWorker();
    const controller = new AbortController();
    const promise = runArchiveJob(async () => fake.worker, request, controller.signal);
    const rejection = expect(promise).rejects.toMatchObject({ code: 'cancelled' });
    await Promise.resolve();
    controller.abort();
    fake.send({ note: 'late', files: [] });
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });
  it('releases a worker returned after cancellation during loading', async () => {
    const fake = fakeWorker();
    const controller = new AbortController();
    const promise = runArchiveJob(
      async () => {
        controller.abort();
        return fake.worker;
      },
      request,
      controller.signal,
    );
    await expect(promise).rejects.toMatchObject({ code: 'cancelled' });
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
    expect(fake.worker.postMessage).not.toHaveBeenCalled();
  });
  it.each([
    { error: 'Invalid ZIP.' },
    { note: 'bad', files: [{ name: '../bad', label: 'bad', buffer: new ArrayBuffer(1) }] },
    { note: 'bad', files: Array(201).fill(null) },
  ])('rejects invalid output and terminates the worker', async (output) => {
    const fake = fakeWorker();
    const promise = runArchiveJob(async () => fake.worker, request, new AbortController().signal);
    const rejection = expect(promise).rejects.toThrow();
    await Promise.resolve();
    fake.send(output);
    await rejection;
    expect(fake.worker.terminate).toHaveBeenCalledOnce();
  });
  it('terminates jobs exceeding 30 seconds', async () => {
    vi.useFakeTimers();
    try {
      const fake = fakeWorker();
      const promise = runArchiveJob(async () => fake.worker, request, new AbortController().signal);
      const rejection = expect(promise).rejects.toThrow(/30 seconds/);
      await vi.advanceTimersByTimeAsync(30_000);
      await rejection;
      expect(fake.worker.terminate).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
