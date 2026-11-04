import { getTool } from '@kitolune/tool-registry';
import {
  parseWorkflow,
  workflowStepSchema,
  WORKFLOW_INPUT,
  type WorkflowStep,
  type WorkflowToolId,
  type WorkflowV1,
} from '@kitolune/processing-core';

export const workflowTools: WorkflowToolId[] = [
  'merge-pdf',
  'rotate-pdf',
  'reverse-pdf-pages',
  'extract-pdf-pages',
  'delete-pdf-pages',
  'watermark-pdf',
  'page-numbers-pdf',
  'compress-pdf',
  'split-pdf',
];
export const workflowToolTitle = (id: WorkflowToolId) => getTool(id)?.title ?? id;

const defaults: Record<WorkflowToolId, WorkflowStep['options']> = {
  'merge-pdf': {},
  'rotate-pdf': { degrees: 90, pages: 'all' },
  'reverse-pdf-pages': {},
  'extract-pdf-pages': { pages: '1' },
  'delete-pdf-pages': { pages: '1' },
  'watermark-pdf': { text: 'DRAFT', opacity: 0.2, position: 'center', angle: 30, pages: 'all' },
  'page-numbers-pdf': { position: 'bottom-right', format: 'n', start: 1, pages: 'all' },
  'compress-pdf': {},
  'split-pdf': { mode: 'every', every: 1 },
};

export function newWorkflowStep(
  toolId: WorkflowToolId,
  inputFrom = [WORKFLOW_INPUT],
): WorkflowStep {
  return workflowStepSchema.parse({
    id: crypto.randomUUID(),
    toolId,
    options: { ...defaults[toolId] },
    inputFrom,
  });
}

export const workflowTemplates: Array<{
  id: string;
  name: string;
  description: string;
  tools: WorkflowToolId[];
}> = [
  {
    id: 'combine-number',
    name: 'Combine & number',
    description: 'Merge selected PDFs, then number every page.',
    tools: ['merge-pdf', 'page-numbers-pdf'],
  },
  {
    id: 'turn-split',
    name: 'Turn & split',
    description: 'Rotate pages, then save each page separately.',
    tools: ['rotate-pdf', 'split-pdf'],
  },
  {
    id: 'draft-copy',
    name: 'Draft copy',
    description: 'Compress supported images, then add a DRAFT watermark.',
    tools: ['compress-pdf', 'watermark-pdf'],
  },
];

export function templateWorkflow(id: string): WorkflowV1 {
  const template = workflowTemplates.find((item) => item.id === id);
  if (!template) throw new Error('This workflow template is unavailable.');
  const steps: WorkflowStep[] = [];
  for (const toolId of template.tools)
    steps.push(newWorkflowStep(toolId, [steps.at(-1)?.id ?? WORKFLOW_INPUT]));
  return parseWorkflow({ schemaVersion: 1, id: crypto.randomUUID(), name: template.name, steps });
}

export function chainSteps(steps: WorkflowStep[]): WorkflowStep[] {
  return steps.map((step, index) => ({
    ...step,
    inputFrom: [steps[index - 1]?.id ?? WORKFLOW_INPUT],
  }));
}

export function isLinearWorkflow(workflow: WorkflowV1): boolean {
  return workflow.steps.every(
    (step, index) =>
      step.inputFrom.length === 1 &&
      step.inputFrom[0] === (workflow.steps[index - 1]?.id ?? WORKFLOW_INPUT),
  );
}
