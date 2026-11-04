import { JobError } from './errors';
import {
  parseWorkflow,
  workflowExecutionOrder,
  WORKFLOW_INPUT,
  WORKFLOW_LIMITS,
  type WorkflowStep,
  type WorkflowStepState,
} from './workflow';

export interface WorkflowRunContext {
  signal: AbortSignal;
  execute: (step: WorkflowStep, files: readonly File[], signal: AbortSignal) => Promise<File[]>;
  onStep?: (event: { stepId: string; state: WorkflowStepState }) => void;
}

function cancelled(signal: AbortSignal) {
  if (signal.aborted)
    throw new JobError('cancelled', 'The workflow was cancelled. Your originals are unchanged.');
}

function checkFiles(files: readonly File[], input: boolean, split = false): void {
  if (!files.length || files.length > WORKFLOW_LIMITS.files)
    throw new Error('A workflow accepts and produces between 1 and 20 files.');
  for (const file of files) {
    if (!(file instanceof File) || !file.size)
      throw new Error('A workflow file is empty or invalid.');
    if (file.size > (input ? WORKFLOW_LIMITS.fileBytes : WORKFLOW_LIMITS.totalBytes))
      throw new Error(
        input
          ? 'Each input PDF must be no larger than 32 MiB.'
          : 'A workflow result exceeds 64 MiB.',
      );
    if (file.type && file.type !== 'application/pdf' && !(split && file.type === 'application/zip'))
      throw new Error('This workflow step requires PDF files.');
  }
  if (files.reduce((size, file) => size + file.size, 0) > WORKFLOW_LIMITS.totalBytes)
    throw new Error('A workflow file collection exceeds 64 MiB.');
}

export async function runWorkflow(
  value: unknown,
  files: readonly File[],
  context: WorkflowRunContext,
): Promise<File[]> {
  cancelled(context.signal);
  const workflow = parseWorkflow(value);
  const order = workflowExecutionOrder(workflow);
  checkFiles(files, true);
  const outputs = new Map<string, File[]>([[WORKFLOW_INPUT, [...files]]]);
  const remaining = new Map<string, number>();
  for (const step of order)
    for (const source of step.inputFrom) remaining.set(source, (remaining.get(source) ?? 0) + 1);
  const terminals = new Set(order.filter((step) => !remaining.has(step.id)).map((step) => step.id));
  const originals = new Set(files);
  let active: WorkflowStep | undefined;
  const finished = new Set<string>();
  try {
    for (const step of order) context.onStep?.({ stepId: step.id, state: 'waiting' });
    for (const step of order) {
      cancelled(context.signal);
      active = step;
      const incoming = step.inputFrom.flatMap((source) => outputs.get(source) ?? []);
      checkFiles(incoming, false);
      if (step.toolId === 'merge-pdf' && incoming.length < 2)
        throw new Error('Merge PDF needs at least two incoming PDFs.');
      context.onStep?.({ stepId: step.id, state: 'running' });
      cancelled(context.signal);
      const result = await context.execute(step, [...incoming], context.signal);
      cancelled(context.signal);
      checkFiles(result, false, step.toolId === 'split-pdf');
      outputs.set(step.id, result);
      const retained = new Set(
        [...outputs.entries()]
          .filter(([key]) => key !== WORKFLOW_INPUT)
          .flatMap(([, items]) => items)
          .filter((file) => !originals.has(file)),
      );
      if ([...retained].reduce((size, file) => size + file.size, 0) > WORKFLOW_LIMITS.retainedBytes)
        throw new Error(
          'This workflow needs more than 128 MiB of intermediate files. Use fewer branches or smaller files.',
        );
      for (const source of step.inputFrom) {
        const consumers = remaining.get(source)! - 1;
        remaining.set(source, consumers);
        if (!consumers && !terminals.has(source)) outputs.delete(source);
      }
      finished.add(step.id);
      context.onStep?.({ stepId: step.id, state: 'done' });
    }
    const result = order
      .filter((step) => terminals.has(step.id))
      .flatMap((step) => outputs.get(step.id)!);
    checkFiles(result, false, true);
    return result;
  } catch (error) {
    const aborted =
      context.signal.aborted || (error instanceof JobError && error.code === 'cancelled');
    if (active && !finished.has(active.id))
      context.onStep?.({ stepId: active.id, state: aborted ? 'cancelled' : 'failed' });
    for (const step of order)
      if (!finished.has(step.id) && step.id !== active?.id)
        context.onStep?.({ stepId: step.id, state: 'cancelled' });
    if (aborted)
      throw new JobError('cancelled', 'The workflow was cancelled. Your originals are unchanged.');
    throw new Error(
      `${active ? `Step ${order.indexOf(active) + 1}: ` : ''}${error instanceof Error ? error.message : 'The workflow could not finish.'}`,
      { cause: error },
    );
  } finally {
    outputs.clear();
  }
}
