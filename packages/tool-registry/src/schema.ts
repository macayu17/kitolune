import { z } from 'zod';

export const toolStatuses = [
  'planned',
  'spike',
  'implemented',
  'verified',
  'released',
  'blocked',
] as const;

export const fidelities = [
  'structure-preserving',
  'visually-faithful',
  'best-effort',
  'experimental',
  'not-applicable',
] as const;

export const toolDefinitionSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    route: z.string().regex(/^\/[a-z0-9-/]+\/$/),
    category: z.string().min(1),
    title: z.string().min(1),
    priority: z.enum(['P0', 'P1', 'P2', 'P3']),
    status: z.enum(toolStatuses),
    inputMime: z.array(z.string().min(1)).min(1),
    outputMime: z.array(z.string().min(1)).min(1),
    engineId: z.string().min(1),
    requiredPack: z.string().min(1).optional(),
    requiresNetwork: z.boolean(),
    offlineAfterInstall: z.boolean(),
    fidelity: z.enum(fidelities),
    indexable: z.boolean(),
    safetyNotes: z.array(z.string().min(1)).min(1),
    limitations: z.array(z.string().min(1)).min(1),
    seo: z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      canonicalPath: z.string().regex(/^\/[a-z0-9-/]+\/$/),
    }),
  })
  .refine((tool) => tool.indexable === false || tool.status === 'released', {
    message: 'Only a released tool can be indexable.',
    path: ['indexable'],
  })
  .refine((tool) => tool.requiresNetwork === false || tool.offlineAfterInstall === false, {
    message: 'A tool that requires a network cannot also be marked offline after install.',
    path: ['offlineAfterInstall'],
  });

export type ToolDefinition = z.infer<typeof toolDefinitionSchema>;
export type ToolStatus = z.infer<typeof toolDefinitionSchema>['status'];
