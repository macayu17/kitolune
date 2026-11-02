import { afterEach, describe, expect, it, vi } from 'vitest';
import { EngineRunner } from '@embedpdf/engines';
import { PdfErrorCode, Task, type PdfErrorReason } from '@embedpdf/models';
import { StudioEngineRunner } from './studio-engine-runner';

type WorkerEvent = Parameters<EngineRunner['handle']>[0];
const request = (data: unknown) => new MessageEvent('message', { data }) as WorkerEvent;
const render = request({
  id: 'render-1',
  type: 'ExecuteRequest',
  data: { name: 'renderPage', args: [{ id: 'synthetic' }, { index: 0 }, {}] },
});
const cancel = request({ id: 'render-1', type: 'AbortRequest' });

function setup() {
  const runner = new StudioEngineRunner();
  const task = new Task<Blob, PdfErrorReason>();
  const renderPage = vi.fn(() => task);
  runner.engine = { renderPage } as unknown as NonNullable<EngineRunner['engine']>;
  const respond = vi.spyOn(runner, 'respond').mockImplementation(() => undefined);
  return { runner, task, renderPage, respond };
}

afterEach(() => vi.restoreAllMocks());

describe('Studio render cancellation bridge', () => {
  it('aborts a pending render and ignores late completion or repeated cancellation', () => {
    const { runner, task, respond } = setup();
    runner.handle(render);
    runner.handle(cancel);
    task.resolve(new Blob(['late']));
    runner.handle(cancel);
    expect(respond).toHaveBeenCalledExactlyOnceWith({
      id: 'render-1',
      type: 'ExecuteResponse',
      data: {
        type: 'error',
        value: {
          type: 'abort',
          reason: { code: PdfErrorCode.Cancelled, message: 'Page rendering was cancelled.' },
        },
      },
    });
  });

  it('forwards progress and success, then releases the completed render', () => {
    const { runner, task, respond } = setup();
    const abort = vi.spyOn(task, 'abort');
    const image = new Blob(['image']);
    runner.handle(render);
    task.progress({ completed: 1 });
    task.resolve(image);
    runner.handle(cancel);
    expect(respond).toHaveBeenNthCalledWith(1, {
      id: 'render-1',
      type: 'ExecuteProgress',
      data: { completed: 1 },
    });
    expect(respond).toHaveBeenLastCalledWith({
      id: 'render-1',
      type: 'ExecuteResponse',
      data: { type: 'result', value: image },
    });
    expect(abort).not.toHaveBeenCalled();
  });

  it('returns a safe terminal failure if rendering throws', () => {
    const { runner, renderPage, respond } = setup();
    renderPage.mockImplementation(() => {
      throw new Error('SYNTHETIC_PRIVATE_MARKER');
    });
    runner.handle(render);
    expect(respond).toHaveBeenCalledExactlyOnceWith({
      id: 'render-1',
      type: 'ExecuteResponse',
      data: {
        type: 'error',
        value: {
          type: 'reject',
          reason: {
            code: PdfErrorCode.Unknown,
            message: 'The page could not be rendered.',
          },
        },
      },
    });
  });

  it('delegates non-render requests to the existing SDK runner', () => {
    const { runner } = setup();
    const handle = vi.spyOn(EngineRunner.prototype, 'handle').mockImplementation(() => undefined);
    const metadata = request({
      id: 'metadata',
      type: 'ExecuteRequest',
      data: { name: 'getMetadata', args: [] },
    });
    runner.handle(metadata);
    expect(handle).toHaveBeenCalledExactlyOnceWith(metadata);
  });
});
