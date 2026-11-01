import type { WorkerLike } from '@kitolune/processing-core';

export function createMergeWorker(): WorkerLike {
  return new Worker(new URL('/workers/merge.worker.js', window.location.origin), {
    type: 'module',
  });
}
