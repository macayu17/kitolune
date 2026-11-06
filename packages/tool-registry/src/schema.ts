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
    parameters: z
      .array(
        z
          .object({
            key: z
              .string()
              .regex(/^[a-z][a-z0-9-]{0,31}$/i)
              .refine((key) => !['constructor', 'prototype'].includes(key.toLowerCase())),
            label: z.string().min(1),
            kind: z.enum(['text', 'textarea', 'number', 'date', 'select']),
            options: z
              .array(z.object({ value: z.string().min(1), label: z.string().min(1) }))
              .min(1)
              .max(16)
              .optional(),
            defaultValue: z.string().optional(),
          })
          .refine(
            (parameter) => parameter.kind !== 'select' || Boolean(parameter.options?.length),
            'Select fields require options.',
          )
          .refine(
            (parameter) =>
              parameter.kind !== 'select' ||
              parameter.defaultValue === undefined ||
              parameter.options?.some((option) => option.value === parameter.defaultValue),
            'The default selection must be an option.',
          )
          .refine(
            (parameter) =>
              !parameter.options ||
              new Set(parameter.options.map((option) => option.value)).size ===
                parameter.options.length,
            'Select options must be unique.',
          ),
      )
      .max(16)
      .refine(
        (parameters) =>
          new Set(parameters.map((parameter) => parameter.key)).size === parameters.length,
        'Parameter keys must be unique.',
      )
      .optional(),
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
export function hasToolRoute(tool: Pick<ToolDefinition, 'status'>): boolean {
  return ['implemented', 'verified', 'released', 'spike'].includes(tool.status);
}
