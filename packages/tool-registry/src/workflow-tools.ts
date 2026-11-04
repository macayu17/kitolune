import type { ToolDefinition } from './schema';

export const workflowBuilder: ToolDefinition = {
  id: 'workflow-builder',
  route: '/workflows/',
  category: 'workflows',
  title: 'Workflow builder',
  priority: 'P1',
  status: 'implemented',
  inputMime: ['application/pdf'],
  outputMime: ['application/pdf', 'application/zip'],
  engineId: 'local-workflow',
  requiredPack: 'merge-pdf',
  requiresNetwork: false,
  offlineAfterInstall: true,
  fidelity: 'best-effort',
  indexable: false,
  safetyNotes: [
    'Files and intermediate results stay in local workers. Originals are not overwritten.',
    'Recipe saving is explicit and contains step settings, never input documents or passwords.',
  ],
  limitations: [
    'Up to 12 steps and 20 input PDFs, 32 MiB each / 64 MiB total. Individual operation limits still apply.',
    'Split is terminal because its output may be a ZIP. Canvas and Steps views share a validated graph; saved recipes retain connections and settings, while node positions are temporary.',
    'Encrypted files, OCR, cloud AI and security operations are excluded. Copied-page operations do not guarantee document-level forms, bookmarks, attachments or signature validity.',
  ],
  seo: {
    title: 'Private PDF workflow builder | Kitolune',
    description:
      'Chain local PDF actions, reuse recipes and download the finished files. No document uploads.',
    canonicalPath: '/workflows/',
  },
};
