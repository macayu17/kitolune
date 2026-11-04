import {
  exportWorkflowRecipe,
  importWorkflowRecipe,
  parseWorkflow,
  type WorkflowV1,
} from '@kitolune/processing-core';

const KEY = 'kitolune-workflow-recipes-v1';
const MAX_RECIPES = 5;
type RecipeStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export async function readSavedWorkflows(
  storage: RecipeStorage = localStorage,
): Promise<WorkflowV1[]> {
  const raw = storage.getItem(KEY);
  if (!raw) return [];
  if (raw.length > 400_000)
    throw new Error('Saved recipes could not be read. Clear saved recipes to start again.');
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !Array.isArray(value) ||
      value.length > MAX_RECIPES ||
      value.some((item) => typeof item !== 'string')
    )
      throw new Error('Invalid saved recipes.');
    const workflows = await Promise.all(value.map((text: string) => importWorkflowRecipe(text)));
    if (new Set(workflows.map((workflow) => workflow.id)).size !== workflows.length)
      throw new Error('Duplicate saved recipe.');
    return workflows;
  } catch {
    throw new Error('Saved recipes could not be read. Clear saved recipes to start again.');
  }
}

export async function saveWorkflowOnDevice(
  value: unknown,
  storage: RecipeStorage = localStorage,
): Promise<WorkflowV1[]> {
  const workflow = parseWorkflow(value);
  const others = (await readSavedWorkflows(storage)).filter((item) => item.id !== workflow.id);
  if (others.length >= MAX_RECIPES)
    throw new Error('Five recipes are saved. Delete one before saving another.');
  const next = [workflow, ...others];
  const recipes = await Promise.all(next.map((item) => exportWorkflowRecipe(item)));
  try {
    storage.setItem(KEY, JSON.stringify(recipes));
  } catch {
    throw new Error('Browser storage is full or unavailable. The recipe was not saved.');
  }
  return next;
}

export async function removeSavedWorkflow(
  id?: string,
  storage: RecipeStorage = localStorage,
): Promise<WorkflowV1[]> {
  if (!id) {
    storage.removeItem(KEY);
    return [];
  }
  const next = (await readSavedWorkflows(storage)).filter((item) => item.id !== id);
  storage.setItem(
    KEY,
    JSON.stringify(await Promise.all(next.map((item) => exportWorkflowRecipe(item)))),
  );
  return next;
}
