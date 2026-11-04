import { describe, expect, it } from 'vitest';
import { parseWorkflow, type WorkflowV1 } from '@kitolune/processing-core';
import { newWorkflowStep } from './workflow-templates';
import {
  connectSteps,
  connectionError,
  disconnectSteps,
  removeGraphStep,
  graphPositions,
} from './workflow-graph';

function graph(): WorkflowV1 {
  return {
    schemaVersion: 1,
    id: 'graph',
    name: 'Graph',
    steps: [
      { ...newWorkflowStep('rotate-pdf'), id: 'rotate' },
      { ...newWorkflowStep('reverse-pdf-pages'), id: 'reverse' },
      { ...newWorkflowStep('merge-pdf', ['rotate', 'reverse']), id: 'merge' },
    ],
  };
}
describe('workflow graph editing', () => {
  it('rejects cycles, duplicate links, unknown endpoints, self-links and split consumers', () => {
    const value = graph();
    expect(connectionError(value, 'merge', 'rotate')).toMatch(/cycle/);
    expect(connectionError(value, 'rotate', 'merge')).toMatch(/already/);
    expect(connectionError(value, 'missing', 'merge')).toMatch(/available/);
    expect(connectionError(value, 'rotate', 'rotate')).toMatch(/itself/);
    value.steps[0] = { ...newWorkflowStep('split-pdf'), id: 'rotate' };
    expect(connectionError(value, 'rotate', 'reverse')).toMatch(/final/);
  });
  it('preserves merge input ordering and leaves disconnected drafts blocked by execution validation', () => {
    const draft = disconnectSteps(graph(), 'reverse', 'merge');
    expect(draft.steps[2]!.inputFrom).toEqual(['rotate']);
    const reconnected = connectSteps(draft, 'reverse', 'merge');
    expect(reconnected.steps[2]!.inputFrom).toEqual(['rotate', 'reverse']);
    expect(parseWorkflow(reconnected)).toEqual(reconnected);
    const empty = disconnectSteps(draft, 'rotate', 'merge');
    expect(() => parseWorkflow(empty)).toThrow();
    expect(connectSteps(empty, '$input', 'merge').steps[2]!.inputFrom).toEqual(['$input']);
  });
  it('removes only the node and its edges without inventing replacement connections', () => {
    const value = removeGraphStep(graph(), 'rotate');
    expect(value.steps.map((s) => s.id)).toEqual(['reverse', 'merge']);
    expect(value.steps[1]!.inputFrom).toEqual(['reverse']);
    expect(graph().steps[2]!.inputFrom).toEqual(['rotate', 'reverse']);
  });
  it('lays out branches deterministically from left to right and handles incomplete drafts', () => {
    const positions = graphPositions(graph());
    expect(positions.rotate!.x).toBe(positions.reverse!.x);
    expect(positions.rotate!.y).not.toBe(positions.reverse!.y);
    expect(positions.merge!.x).toBeGreaterThan(positions.rotate!.x);
    expect(positions).toEqual(graphPositions(graph()));
    const draft = graph();
    draft.steps[0]!.inputFrom = [];
    expect(graphPositions(draft).rotate).toBeDefined();
  });
});
