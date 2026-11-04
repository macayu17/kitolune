import { z } from 'zod';

export const WORKFLOW_INPUT = '$input';
export const WORKFLOW_LIMITS = {
  steps: 12,
  files: 20,
  fileBytes: 32 * 1024 * 1024,
  totalBytes: 64 * 1024 * 1024,
  retainedBytes: 128 * 1024 * 1024,
  recipeBytes: 64 * 1024,
} as const;

const id = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-zA-Z0-9_-]+$/);
const range = z
  .string()
  .trim()
  .min(1)
  .max(2000)
  .regex(/^[\d,\-\s]+$/);
const pages = z.union([z.literal('all'), range]);
const empty = z.object({}).strict();
const common = {
  id,
  inputFrom: z
    .array(z.union([z.literal(WORKFLOW_INPUT), id]))
    .min(1)
    .max(13),
};

export const workflowStepSchema = z.discriminatedUnion('toolId', [
  z.object({ ...common, toolId: z.literal('merge-pdf'), options: empty }).strict(),
  z
    .object({
      ...common,
      toolId: z.literal('rotate-pdf'),
      options: z
        .object({
          degrees: z.union([z.literal(90), z.literal(180), z.literal(270)]),
          pages,
        })
        .strict(),
    })
    .strict(),
  z.object({ ...common, toolId: z.literal('reverse-pdf-pages'), options: empty }).strict(),
  z
    .object({
      ...common,
      toolId: z.literal('extract-pdf-pages'),
      options: z.object({ pages: range }).strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      toolId: z.literal('delete-pdf-pages'),
      options: z.object({ pages: range }).strict(),
    })
    .strict(),
  z.object({ ...common, toolId: z.literal('compress-pdf'), options: empty }).strict(),
  z
    .object({
      ...common,
      toolId: z.literal('watermark-pdf'),
      options: z
        .object({
          text: z
            .string()
            .min(1)
            .max(80)
            .refine((text) => !/[\r\n]/.test(text), 'Use one line for the watermark.'),
          opacity: z.number().min(0.05).max(1),
          position: z.enum(['center', 'top', 'bottom']),
          angle: z.union([z.literal(0), z.literal(30), z.literal(45)]),
          pages,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      toolId: z.literal('page-numbers-pdf'),
      options: z
        .object({
          position: z.enum([
            'bottom-left',
            'bottom-center',
            'bottom-right',
            'top-left',
            'top-center',
            'top-right',
          ]),
          format: z.enum([
            'n',
            'n-of-total',
            'page-n',
            'roman',
            'roman-upper',
            'letter',
            'letter-upper',
          ]),
          start: z.number().int().min(1).max(9999),
          pages,
        })
        .strict(),
    })
    .strict(),
  z
    .object({
      ...common,
      toolId: z.literal('split-pdf'),
      options: z.discriminatedUnion('mode', [
        z.object({ mode: z.literal('pages') }).strict(),
        z.object({ mode: z.literal('every'), every: z.number().int().min(1).max(1000) }).strict(),
        z
          .object({
            mode: z.literal('ranges'),
            ranges: z
              .string()
              .trim()
              .min(1)
              .max(2000)
              .regex(/^[\d,;\-\s]+$/),
          })
          .strict(),
      ]),
    })
    .strict(),
]);

const workflowSchema = z
  .object({
    schemaVersion: z.literal(1),
    id,
    name: z.string().trim().min(1).max(80),
    steps: z.array(workflowStepSchema).min(1).max(WORKFLOW_LIMITS.steps),
  })
  .strict();

export type WorkflowStep = z.infer<typeof workflowStepSchema>;
export type WorkflowToolId = WorkflowStep['toolId'];
export type WorkflowV1 = z.infer<typeof workflowSchema>;
export type WorkflowStepState = 'waiting' | 'running' | 'done' | 'failed' | 'cancelled';

export function parseWorkflow(value: unknown): WorkflowV1 {
  const parsed = workflowSchema.safeParse(value);
  if (!parsed.success)
    throw new Error(`Invalid workflow: ${parsed.error.issues[0]?.message ?? 'Check the recipe.'}`);
  workflowExecutionOrder(parsed.data);
  return parsed.data;
}

export function workflowExecutionOrder(workflow: WorkflowV1): WorkflowStep[] {
  const nodes = new Map(workflow.steps.map((step) => [step.id, step]));
  if (nodes.size !== workflow.steps.length)
    throw new Error('Every workflow step needs a unique ID.');
  for (const step of workflow.steps) {
    if (new Set(step.inputFrom).size !== step.inputFrom.length)
      throw new Error('A step cannot use the same input twice.');
    for (const source of step.inputFrom) {
      if (source === WORKFLOW_INPUT) continue;
      const parent = nodes.get(source);
      if (!parent) throw new Error('A workflow step refers to a missing input.');
      if (parent.toolId === 'split-pdf')
        throw new Error('Split PDF must be a final step because its output may be a ZIP.');
    }
  }
  const order: WorkflowStep[] = [];
  const visited = new Set<string>();
  while (order.length < workflow.steps.length) {
    const step = workflow.steps.find(
      (item) =>
        !visited.has(item.id) &&
        item.inputFrom.every((source) => source === WORKFLOW_INPUT || visited.has(source)),
    );
    if (!step) throw new Error('Workflow steps cannot contain a cycle.');
    visited.add(step.id);
    order.push(step);
  }
  return order;
}

async function checksum(workflow: WorkflowV1): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(workflow)),
  );
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function assertRecipeSize(text: string): void {
  if (
    text.length > WORKFLOW_LIMITS.recipeBytes ||
    new TextEncoder().encode(text).byteLength > WORKFLOW_LIMITS.recipeBytes
  )
    throw new Error('Workflow recipes are limited to 64 KiB.');
}

export async function exportWorkflowRecipe(value: unknown): Promise<string> {
  const workflow = parseWorkflow(value);
  const text = JSON.stringify(
    { format: 'kitolune-workflow', version: 1, checksum: await checksum(workflow), workflow },
    null,
    2,
  );
  assertRecipeSize(text);
  return text;
}

export async function importWorkflowRecipe(text: string): Promise<WorkflowV1> {
  assertRecipeSize(text);
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new Error('The workflow recipe is not valid JSON.');
  }
  const envelope = z
    .object({
      format: z.literal('kitolune-workflow'),
      version: z.literal(1),
      checksum: z.string().regex(/^[a-f0-9]{64}$/),
      workflow: workflowSchema,
    })
    .strict()
    .safeParse(value);
  if (!envelope.success)
    throw new Error('This workflow recipe has an unsupported format, version or options.');
  const workflow = parseWorkflow(envelope.data.workflow);
  if ((await checksum(workflow)) !== envelope.data.checksum)
    throw new Error('The workflow checksum does not match. The recipe may be damaged or edited.');
  return workflow;
}
