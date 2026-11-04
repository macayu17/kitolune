import { describe, expect, it } from 'vitest';
import { parseWorkflow } from '@kitolune/processing-core';
import { readSavedWorkflows, removeSavedWorkflow, saveWorkflowOnDevice } from './workflow-storage';
import {
  chainSteps,
  isLinearWorkflow,
  newWorkflowStep,
  templateWorkflow,
  workflowTemplates,
  workflowTools,
} from './workflow-templates';

function storage() {
  const rows = new Map<string, string>();
  return {
    rows,
    getItem: (key: string) => rows.get(key) ?? null,
    setItem: (key: string, value: string) => {
      rows.set(key, value);
    },
    removeItem: (key: string) => {
      rows.delete(key);
    },
  };
}

describe('workflow templates and local recipes', () => {
  it('all offered operations and presets satisfy the real workflow schema', () => {
    for (const id of workflowTools) {
      const step = newWorkflowStep(id);
      expect(
        parseWorkflow({ schemaVersion: 1, id: 'a', name: 'Example', steps: [step] }).steps[0]!
          .toolId,
      ).toBe(id);
    }
    for (const template of workflowTemplates) {
      const workflow = templateWorkflow(template.id);
      expect(isLinearWorkflow(workflow)).toBe(true);
      expect(parseWorkflow(workflow).steps.map((step) => step.toolId)).toEqual(template.tools);
    }
  });
  it('reordering reconnects a linear chain without losing settings', () => {
    const workflow = templateWorkflow('combine-number');
    const reordered = chainSteps([...workflow.steps].reverse());
    expect(reordered[0]!.inputFrom).toEqual(['$input']);
    expect(reordered[1]!.inputFrom).toEqual([reordered[0]!.id]);
    expect(reordered[0]!.options).toEqual(workflow.steps[1]!.options);
  });
  it('persists only on Save, restores checked recipes, replaces by ID and deletes', async () => {
    const saved = storage();
    const workflow = templateWorkflow('combine-number');
    expect(await readSavedWorkflows(saved)).toEqual([]);
    expect(saved.rows.size).toBe(0);
    await saveWorkflowOnDevice(workflow, saved);
    expect(await readSavedWorkflows(saved)).toEqual([workflow]);
    await saveWorkflowOnDevice({ ...workflow, name: 'Updated recipe' }, saved);
    expect(await readSavedWorkflows(saved)).toEqual([{ ...workflow, name: 'Updated recipe' }]);
    expect([...saved.rows.values()].join('')).not.toContain('private.pdf');
    expect(await removeSavedWorkflow(workflow.id, saved)).toEqual([]);
  });
  it('refuses a sixth recipe without replacing earlier saves', async () => {
    const saved = storage();
    for (let i = 0; i < 5; i++)
      await saveWorkflowOnDevice(templateWorkflow('combine-number'), saved);
    const before = [...saved.rows.values()];
    await expect(saveWorkflowOnDevice(templateWorkflow('turn-split'), saved)).rejects.toThrow(
      /Five recipes/,
    );
    expect([...saved.rows.values()]).toEqual(before);
  });
  it('reports quota/corrupt storage failure and offers an explicit clear', async () => {
    const saved = storage();
    await expect(
      saveWorkflowOnDevice(templateWorkflow('combine-number'), {
        ...saved,
        setItem: () => {
          throw new DOMException('full', 'QuotaExceededError');
        },
      }),
    ).rejects.toThrow(/not saved/);
    saved.setItem('kitolune-workflow-recipes-v1', '["broken"]');
    await expect(readSavedWorkflows(saved)).rejects.toThrow(/Clear saved recipes/);
    await removeSavedWorkflow(undefined, saved);
    expect(await readSavedWorkflows(saved)).toEqual([]);
  });
});
