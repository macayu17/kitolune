import { EngineRunner } from '@embedpdf/engines';
import { PdfErrorCode } from '@embedpdf/models';

type WorkerEvent = Parameters<EngineRunner['handle']>[0];
type RenderTask = ReturnType<NonNullable<EngineRunner['engine']>['renderPage']>;
type RenderResponse = Extract<
  Parameters<EngineRunner['respond']>[0],
  { type: 'ExecuteResponse' }
>['data'];

// The pinned SDK runner ignores AbortRequest, so retain render tasks at this boundary.
export class StudioEngineRunner extends EngineRunner {
  private readonly renders = new Map<string, RenderTask>();

  override handle(event: WorkerEvent): void {
    const request = event.data;
    const pending = request.type === 'AbortRequest' ? this.renders.get(request.id) : undefined;
    if (pending) {
      pending.abort({ code: PdfErrorCode.Cancelled, message: 'Page rendering was cancelled.' });
      return;
    }
    if (request.type !== 'ExecuteRequest' || request.data.name !== 'renderPage' || !this.engine) {
      super.handle(event);
      return;
    }
    const respond = (data: RenderResponse) => {
      this.renders.delete(request.id);
      this.respond({ id: request.id, type: 'ExecuteResponse', data });
    };
    try {
      const task = this.engine.renderPage(...request.data.args);
      this.renders.set(request.id, task);
      task.onProgress((data) => this.respond({ id: request.id, type: 'ExecuteProgress', data }));
      task.wait(
        (value) => respond({ type: 'result', value }),
        (value) => respond({ type: 'error', value }),
      );
    } catch {
      respond({
        type: 'error',
        value: {
          type: 'reject',
          reason: { code: PdfErrorCode.Unknown, message: 'The page could not be rendered.' },
        },
      });
    }
  }
}
