import { getTool } from '@kitolune/tool-registry';
import {
  JobError,
  createMergeRunner,
  parseWorkflow,
  runWorkflow,
  type MergeRunResult,
  type WorkflowRunContext,
  type WorkflowStep,
} from '@kitolune/processing-core';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';
import { createMergeWorker } from './merge-worker';
import { isAvailable } from './tool-groups';
import { validateIntake } from './file-discovery';

export async function runPdfWorkflow(
  value: unknown,
  files: readonly File[],
  context: Pick<WorkflowRunContext, 'signal' | 'onStep'>,
): Promise<File[]> {
  const workflow = parseWorkflow(value);
  for (const step of workflow.steps) {
    const tool = getTool(step.toolId);
    if (!tool || !isAvailable(tool) || tool.requiredPack !== 'merge-pdf')
      throw new Error('A workflow tool is unavailable in this build.');
  }
  validateIntake(files);
  for (const file of files) {
    if (context.signal.aborted) throw new JobError('cancelled', 'The workflow was cancelled.');
    if (!isPdfBytes(new Uint8Array(await file.slice(0, 5).arrayBuffer())))
      throw new Error('Choose PDF files. A selected file does not have a PDF signature.');
  }
  const runner = createMergeRunner(createMergeWorker);
  const handlers = { signal: context.signal, onProgress: () => undefined };
  async function execute(
    step: WorkflowStep,
    incoming: readonly File[],
    signal: AbortSignal,
  ): Promise<File[]> {
    const results: File[] = [];
    const groups = step.toolId === 'merge-pdf' ? [incoming] : incoming.map((file) => [file]);
    for (const group of groups) {
      if (signal.aborted) throw new Error('The workflow was cancelled.');
      const file = group[0]!;
      let output: MergeRunResult;
      switch (step.toolId) {
        case 'merge-pdf':
          output = await runner.merge(group, handlers);
          break;
        case 'rotate-pdf':
          output = await runner.rotate(file, step.options, handlers);
          break;
        case 'split-pdf':
          output = await runner.split(file, step.options, handlers);
          break;
        case 'reverse-pdf-pages':
          output = await runner.save('reverse', group, { pages: 'all' }, handlers);
          break;
        case 'extract-pdf-pages':
          output = await runner.save('extract', group, step.options, handlers);
          break;
        case 'delete-pdf-pages':
          output = await runner.save('delete', group, step.options, handlers);
          break;
        case 'watermark-pdf':
          output = await runner.save('watermark', group, step.options, handlers);
          break;
        case 'page-numbers-pdf':
          output = await runner.save('number', group, step.options, handlers);
          break;
        case 'compress-pdf':
          output = await runner.save('repack', group, { pages: 'all' }, handlers);
          break;
      }
      try {
        if (step.toolId === 'compress-pdf' && output.byteLength >= file.size) results.push(file);
        else
          results.push(
            new File([output.blob], `${results.length + 1}-${output.suggestedName}`, {
              type: output.blob.type || 'application/pdf',
            }),
          );
      } finally {
        output.revoke();
      }
    }
    return results;
  }
  try {
    return await runWorkflow(workflow, files, { ...context, execute });
  } finally {
    runner.dispose();
  }
}
