import { expect, it } from 'vitest';
import { toolsWithRoutes } from '@kitolune/tool-registry';
import { toolCheckNote } from './tool-checks';

it('has a recorded check for every published tool', () => {
  expect(
    toolsWithRoutes()
      .filter((tool) => !toolCheckNote(tool.id))
      .map((tool) => tool.id),
  ).toEqual([]);
});
