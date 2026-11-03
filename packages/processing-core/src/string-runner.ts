import { JobError } from './errors';
import type { WorkerLike, WorkerMessageEvent } from './runner';
import { parseStringRequest, type StringRequest } from './string-request';
export type { StringRequest } from './string-request';

export async function runStringJob(
  factory: (signal: AbortSignal) => Promise<WorkerLike>,
  request: StringRequest,
  signal: AbortSignal,
): Promise<string> {
  if (signal.aborted) throw new JobError('cancelled', 'The action was cancelled.');
  const safe = parseStringRequest(request);
  const worker = await factory(signal);
  if (signal.aborted) {
    worker.terminate();
    throw new JobError('cancelled', 'The action was cancelled.');
  }
  return new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (result?: string, error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      worker.removeEventListener('message', receive);
      worker.removeEventListener('error', fail);
      worker.removeEventListener('messageerror', fail);
      worker.terminate();
      if (error) reject(error);
      else resolve(result!);
    };
    const cancel = () => finish(undefined, new JobError('cancelled', 'The action was cancelled.'));
    const fail = () => finish(undefined, new Error('The local tool stopped. Try again.'));
    const receive = (event: WorkerMessageEvent) => {
      const data = event.data as { result?: unknown; error?: unknown } | null;
      if (data && typeof data.result === 'string' && data.result.length <= 4_194_304)
        finish(data.result);
      else
        finish(
          undefined,
          new Error(
            data && typeof data.error === 'string'
              ? data.error
              : 'The tool returned an invalid result.',
          ),
        );
    };
    const timer = setTimeout(
      () =>
        finish(
          undefined,
          new Error('Processing exceeded 15 seconds. Try a smaller input or a simpler expression.'),
        ),
      15_000,
    );
    signal.addEventListener('abort', cancel, { once: true });
    worker.addEventListener('message', receive);
    worker.addEventListener('error', fail);
    worker.addEventListener('messageerror', fail);
    try {
      worker.postMessage(safe);
    } catch {
      fail();
    }
  });
}
