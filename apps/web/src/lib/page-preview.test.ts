import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Task, type PdfErrorReason } from '@embedpdf/models';
import type * as PagePreviewModule from './page-preview';

const mocks = vi.hoisted(() => ({ load: vi.fn(), start: vi.fn() }));
vi.mock('./studio-pack', () => ({ loadStudioWasm: mocks.load }));
vi.mock('./studio-engine', () => ({ createStudioEngine: mocks.start }));

function resolved<T>(value: T) {
  const task = new Task<T, PdfErrorReason>();
  task.resolve(value);
  return task;
}

const file = () => new File(['%PDF-synthetic'], 'synthetic.pdf');
let preview: typeof PagePreviewModule;
let revokePack: ReturnType<typeof vi.fn>;
let renderPage: ReturnType<typeof vi.fn>;
let closeDocument: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  mocks.load.mockReset();
  mocks.start.mockReset();
  vi.stubGlobal('OffscreenCanvas', class {});
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:synthetic-preview');
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  revokePack = vi.fn();
  renderPage = vi.fn(() => resolved(new Blob(['synthetic image'])));
  closeDocument = vi.fn(() => resolved(true));
  mocks.load.mockResolvedValue({
    bytes: new ArrayBuffer(0),
    workerUrl: 'blob:worker',
    revoke: revokePack,
  });
  mocks.start.mockResolvedValue({
    dispose: vi.fn(),
    engine: {
      openDocumentBuffer: vi.fn(() =>
        resolved({
          id: 'synthetic',
          pages: [{ index: 0, rotation: 0, size: { width: 612, height: 792 } }],
        }),
      ),
      renderPage,
      closeDocument,
    },
  });
  preview = await import('./page-preview');
});

afterEach(() => {
  preview.releasePagePreviews();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('merge PDF previews', () => {
  it('settles unreadable input files without leaving the optional preview pending', async () => {
    const source = file();
    vi.spyOn(source, 'arrayBuffer').mockRejectedValue(new Error('SYNTHETIC_PRIVATE_MARKER'));
    expect(await preview.renderFirstPage(source, new AbortController().signal)).toBeNull();
    expect(
      await preview.renderDocumentPages(source, {
        edge: 960,
        maxPages: 40,
        signal: new AbortController().signal,
      }),
    ).toBeNull();
    expect(renderPage).not.toHaveBeenCalled();
  });

  it('does not open a document if previews were cleared while reading its bytes', async () => {
    const source = file();
    let finish!: (bytes: ArrayBuffer) => void;
    const read = vi.spyOn(source, 'arrayBuffer').mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const result = preview.renderFirstPage(source, new AbortController().signal);
    await vi.waitFor(() => expect(read).toHaveBeenCalled());
    const started = await mocks.start.mock.results[0]!.value;
    preview.releasePagePreviews();
    finish(new ArrayBuffer(0));
    expect(await result).toBeNull();
    expect(started.engine.openDocumentBuffer).not.toHaveBeenCalled();
  });

  it('does not send a close request to a worker already terminated by clearing previews', async () => {
    const task = new Task<Blob, PdfErrorReason>();
    renderPage.mockReturnValue(task);
    const result = preview.renderFirstPage(file(), new AbortController().signal);
    await vi.waitFor(() => expect(renderPage).toHaveBeenCalled());
    preview.releasePagePreviews();
    task.reject({ code: 1, message: 'Synthetic worker stopped.' });
    expect(await result).toBeNull();
    expect(closeDocument).not.toHaveBeenCalled();
  });
  it('does not load the optional pack without worker canvas support', async () => {
    vi.stubGlobal('OffscreenCanvas', undefined);
    expect(await preview.renderFirstPage(file(), new AbortController().signal)).toBeNull();
    expect(mocks.load).not.toHaveBeenCalled();
  });

  it('releases verified pack URLs when worker startup fails', async () => {
    mocks.start.mockRejectedValue(new Error('Synthetic startup failure'));
    expect(await preview.renderFirstPage(file(), new AbortController().signal)).toBeNull();
    expect(revokePack).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending render and closes its document without creating a URL', async () => {
    const task = new Task<Blob, PdfErrorReason>();
    renderPage.mockReturnValue(task);
    const abort = vi.spyOn(task, 'abort');
    const controller = new AbortController();
    const result = preview.renderFirstPage(file(), controller.signal);
    await vi.waitFor(() => expect(renderPage).toHaveBeenCalled());
    controller.abort();
    const value = await Promise.race([
      result,
      new Promise((resolve) => setTimeout(() => resolve('still rendering'), 50)),
    ]);
    task.resolve(new Blob(['late synthetic image']));
    await result;
    expect(value).toBeNull();
    expect(abort).toHaveBeenCalledTimes(1);
    expect(closeDocument).toHaveBeenCalledTimes(1);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  it('disposes a late startup result after previews have been released', async () => {
    const started = await mocks.start();
    mocks.start.mockClear();
    let finish!: (value: typeof started) => void;
    mocks.start.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const result = preview.renderFirstPage(file(), new AbortController().signal);
    await vi.waitFor(() => expect(mocks.start).toHaveBeenCalled());
    preview.releasePagePreviews();
    finish(started);
    expect(await result).toBeNull();
    expect(started.dispose).toHaveBeenCalledTimes(1);
    expect(renderPage).not.toHaveBeenCalled();
  });
});
