import { WORKFLOW_INPUT, type WorkflowV1 } from '@kitolune/processing-core';

export function connectionError(workflow: WorkflowV1, source: string, target: string): string {
  const from = workflow.steps.find((step) => step.id === source);
  const to = workflow.steps.find((step) => step.id === target);
  if ((!from && source !== WORKFLOW_INPUT) || !to)
    return 'Choose available input and operation nodes.';
  if (source === target) return 'A node cannot connect to itself.';
  if (from?.toolId === 'split-pdf') return 'Split PDF must stay a final operation.';
  if (to.inputFrom.includes(source)) return 'These nodes are already connected.';
  const pending = [source];
  const visited = new Set<string>();
  while (pending.length) {
    const id = pending.pop()!;
    if (id === target) return 'This connection would create a cycle.';
    if (visited.has(id)) continue;
    visited.add(id);
    pending.push(...(workflow.steps.find((step) => step.id === id)?.inputFrom ?? []));
  }
  return '';
}

export function connectSteps(workflow: WorkflowV1, source: string, target: string): WorkflowV1 {
  const error = connectionError(workflow, source, target);
  if (error) throw new Error(error);
  return {
    ...workflow,
    steps: workflow.steps.map((step) =>
      step.id === target ? { ...step, inputFrom: [...step.inputFrom, source] } : step,
    ),
  };
}

export function disconnectSteps(workflow: WorkflowV1, source: string, target: string): WorkflowV1 {
  return {
    ...workflow,
    steps: workflow.steps.map((step) =>
      step.id === target
        ? { ...step, inputFrom: step.inputFrom.filter((id) => id !== source) }
        : step,
    ),
  };
}

export function removeGraphStep(workflow: WorkflowV1, id: string): WorkflowV1 {
  return {
    ...workflow,
    steps: workflow.steps
      .filter((step) => step.id !== id)
      .map((step) => ({ ...step, inputFrom: step.inputFrom.filter((source) => source !== id) })),
  };
}

export function graphPositions(workflow: WorkflowV1): Record<string, { x: number; y: number }> {
  const depth = new Map<string, number>([[WORKFLOW_INPUT, 0]]);
  const pending = [...workflow.steps];
  while (pending.length) {
    const index = pending.findIndex((step) => step.inputFrom.every((id) => depth.has(id)));
    if (index < 0) {
      for (const step of pending) depth.set(step.id, 1);
      break;
    }
    const step = pending.splice(index, 1)[0]!;
    depth.set(step.id, 1 + Math.max(0, ...step.inputFrom.map((id) => depth.get(id)!)));
  }
  const lanes = new Map<number, number>();
  const positions = Object.fromEntries(
    [...depth].map(([id, column]) => {
      const row = lanes.get(column) ?? 0;
      lanes.set(column, row + 1);
      return [id, { x: column * 280, y: row * 150 + 60 }];
    }),
  );
  const terminalColumn = (Math.max(...depth.values()) + 1) * 280;
  const terminals = workflow.steps.filter(
    (step) => !workflow.steps.some((other) => other.inputFrom.includes(step.id)),
  );
  terminals.forEach((step, index) => {
    positions[`$download-${step.id}`] = { x: terminalColumn, y: index * 150 + 60 };
  });
  return positions;
}
