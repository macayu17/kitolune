import { describe, expect, it, vi } from 'vitest';
import {
  exportWorkflowRecipe,
  importWorkflowRecipe,
  parseWorkflow,
  workflowExecutionOrder,
  WORKFLOW_INPUT,
  type WorkflowV1,
  type WorkflowStep,
} from './workflow';
import { runWorkflow } from './workflow-runner';

const pdf = (text = 'original') => new File([text], 'sample.pdf', { type: 'application/pdf' });
const rotation = (id: string, source = WORKFLOW_INPUT): WorkflowStep => ({
  id,
  toolId: 'rotate-pdf',
  inputFrom: [source],
  options: { degrees: 90, pages: 'all' },
});
const recipe = (...steps: WorkflowStep[]): WorkflowV1 => ({
  schemaVersion: 1,
  id: 'test-workflow',
  name: 'Test workflow',
  steps,
});
const sizedPdf = (size: number) => {
  const file = pdf();
  Object.defineProperty(file, 'size', { value: size });
  return file;
};

describe('workflow recipes', () => {
  it('round-trips a checksummed recipe with only operation settings', async () => {
    const workflow = recipe(rotation('turn'));
    const text = await exportWorkflowRecipe(workflow);
    expect(await importWorkflowRecipe(text)).toEqual(workflow);
    expect(JSON.parse(text).checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(text).not.toContain('sample.pdf');
  });
  it('rejects checksum mutations, unknown versions and injected fields', async () => {
    const envelope = JSON.parse(await exportWorkflowRecipe(recipe(rotation('turn'))));
    envelope.workflow.name = 'Changed';
    await expect(importWorkflowRecipe(JSON.stringify(envelope))).rejects.toThrow(/checksum/);
    envelope.version = 2;
    await expect(importWorkflowRecipe(JSON.stringify(envelope))).rejects.toThrow(/unsupported/);
    expect(() => parseWorkflow({ ...recipe(rotation('turn')), files: ['private.pdf'] })).toThrow(
      /Invalid workflow/,
    );
    expect(() =>
      parseWorkflow(
        recipe({
          ...rotation('turn'),
          options: { degrees: 90, pages: 'all', url: 'https://example.invalid/' },
        } as unknown as WorkflowStep),
      ),
    ).toThrow();
    await expect(importWorkflowRecipe(' '.repeat(65537))).rejects.toThrow(/64 KiB/);
    await expect(importWorkflowRecipe('{broken')).rejects.toThrow(/JSON/);
  });
  it('validates cycles, references, duplicate IDs and duplicate inputs', () => {
    expect(() => parseWorkflow(recipe(rotation('a', 'b'), rotation('b', 'a')))).toThrow(/cycle/);
    expect(() => parseWorkflow(recipe(rotation('a', 'missing')))).toThrow(/missing/);
    expect(() => parseWorkflow(recipe(rotation('a'), rotation('a')))).toThrow(/unique/);
    expect(() =>
      parseWorkflow(recipe({ ...rotation('a'), inputFrom: [WORKFLOW_INPUT, WORKFLOW_INPUT] })),
    ).toThrow(/same input/);
  });
  it('refuses unavailable tools, invalid options and post-split processing', () => {
    expect(() =>
      parseWorkflow(recipe({ ...rotation('a'), toolId: 'encrypt-pdf' } as unknown as WorkflowStep)),
    ).toThrow();
    expect(() =>
      parseWorkflow(
        recipe({
          ...rotation('a'),
          options: { degrees: 45, pages: 'all' },
        } as unknown as WorkflowStep),
      ),
    ).toThrow();
    expect(() =>
      parseWorkflow(
        recipe({
          id: 's',
          toolId: 'split-pdf',
          inputFrom: [WORKFLOW_INPUT],
          options: { mode: 'every', every: 0 },
        }),
      ),
    ).toThrow();
    expect(() =>
      parseWorkflow(
        recipe(
          { id: 's', toolId: 'split-pdf', inputFrom: [WORKFLOW_INPUT], options: { mode: 'pages' } },
          rotation('a', 's'),
        ),
      ),
    ).toThrow(/final step/);
  });
  it('orders imported forward references deterministically', () => {
    const workflow = recipe(rotation('b', 'a'), rotation('a'));
    expect(workflowExecutionOrder(parseWorkflow(workflow)).map((step) => step.id)).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('workflow execution', () => {
  it('passes branch outputs to merge in declared input order and preserves originals', async () => {
    const original = pdf();
    const seen: string[][] = [];
    const workflow = recipe(rotation('a'), rotation('b'), {
      id: 'join',
      toolId: 'merge-pdf',
      inputFrom: ['b', 'a'],
      options: {},
    });
    const result = await runWorkflow(workflow, [original], {
      signal: new AbortController().signal,
      execute: async (step, incoming) => {
        seen.push([step.id, ...(await Promise.all(incoming.map((file) => file.text())))]);
        return [pdf(step.id)];
      },
    });
    expect(seen).toEqual([
      ['a', 'original'],
      ['b', 'original'],
      ['join', 'b', 'a'],
    ]);
    expect(await result[0]!.text()).toBe('join');
    expect(await original.text()).toBe('original');
  });
  it('emits waiting/running/done progress and keeps only terminal results', async () => {
    const events: string[] = [];
    const result = await runWorkflow(recipe(rotation('a'), rotation('b', 'a')), [pdf()], {
      signal: new AbortController().signal,
      execute: async (step) => [pdf(step.id)],
      onStep: ({ stepId, state }) => events.push(`${stepId}:${state}`),
    });
    expect(events).toEqual([
      'a:waiting',
      'b:waiting',
      'a:running',
      'a:done',
      'b:running',
      'b:done',
    ]);
    expect(result).toHaveLength(1);
    expect(await result[0]!.text()).toBe('b');
  });
  it('releases consumed intermediate references so a long chain stays within budget', async () => {
    const steps = Array.from({ length: 9 }, (_, index) =>
      rotation(`s${index}`, index ? `s${index - 1}` : WORKFLOW_INPUT),
    );
    const result = await runWorkflow(recipe(...steps), [pdf()], {
      signal: new AbortController().signal,
      execute: async () => [sizedPdf(20 * 1024 * 1024)],
    });
    expect(result).toHaveLength(1);
  });
  it('bounds inputs and retained branches before exposing any result', async () => {
    const execute = vi.fn();
    const context = { signal: new AbortController().signal, execute };
    await expect(
      runWorkflow(recipe(rotation('a')), [sizedPdf(32 * 1024 * 1024 + 1)], context),
    ).rejects.toThrow(/32 MiB/);
    await expect(
      runWorkflow(
        recipe(rotation('a')),
        [new File(['x'], 'x.png', { type: 'image/png' })],
        context,
      ),
    ).rejects.toThrow(/PDF/);
    expect(execute).not.toHaveBeenCalled();
    await expect(
      runWorkflow(recipe(rotation('a'), rotation('b'), rotation('c')), [pdf()], {
        signal: context.signal,
        execute: async () => [sizedPdf(50 * 1024 * 1024)],
      }),
    ).rejects.toThrow(/128 MiB/);
  });
  it('stops on failure and marks remaining steps cancelled', async () => {
    const execute = vi.fn(async () => {
      throw new Error('Invalid PDF.');
    });
    const events: string[] = [];
    await expect(
      runWorkflow(recipe(rotation('a'), rotation('b', 'a')), [pdf()], {
        signal: new AbortController().signal,
        execute,
        onStep: ({ stepId, state }) => events.push(`${stepId}:${state}`),
      }),
    ).rejects.toThrow('Step 1: Invalid PDF.');
    expect(execute).toHaveBeenCalledOnce();
    expect(events.slice(-2)).toEqual(['a:failed', 'b:cancelled']);
  });
  it('drops late output after cancellation and never starts another step', async () => {
    const controller = new AbortController();
    const execute = vi.fn(async () => {
      controller.abort();
      return [pdf('late')];
    });
    const events: string[] = [];
    await expect(
      runWorkflow(recipe(rotation('a'), rotation('b', 'a')), [pdf()], {
        signal: controller.signal,
        execute,
        onStep: ({ stepId, state }) => events.push(`${stepId}:${state}`),
      }),
    ).rejects.toMatchObject({ code: 'cancelled' });
    expect(execute).toHaveBeenCalledOnce();
    expect(events).not.toContain('a:done');
    expect(events.slice(-2)).toEqual(['a:cancelled', 'b:cancelled']);
  });
  it('refuses ZIP output from a PDF-only step', async () => {
    await expect(
      runWorkflow(recipe(rotation('a')), [pdf()], {
        signal: new AbortController().signal,
        execute: async () => [new File(['x'], 'x.zip', { type: 'application/zip' })],
      }),
    ).rejects.toThrow(/requires PDF/);
  });
});
