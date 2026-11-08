import type { ToolDefinition } from './schema';

export const aiTools: ToolDefinition[] = [
  {
    id: 'local-document-search',
    route: '/ai/document-search/',
    title: 'Semantic document search',
    description: 'Find related passages in PDF or text by meaning.',
  },
  {
    id: 'local-text-similarity',
    route: '/ai/text-similarity/',
    title: 'Text similarity',
    description: 'Compare the meaning of two short passages with an on-device model.',
  },
].map(
  ({ description, ...tool }) =>
    ({
      ...tool,
      category: 'workflows',
      priority: 'P1',
      status: 'spike',
      inputMime:
        tool.id === 'local-document-search'
          ? ['application/pdf', 'text/plain', 'text/markdown']
          : ['text/plain'],
      outputMime: ['text/plain'],
      engineId: 'local-embeddings',
      requiredPack: 'local-ai',
      requiresNetwork: false,
      offlineAfterInstall: true,
      fidelity: 'experimental',
      indexable: false,
      safetyNotes: [
        'The model and runtime are explicitly installed static files. Text and embeddings stay in a network-disabled worker.',
        'Documents and results are ephemeral. Original files are not overwritten.',
      ],
      limitations: [
        'English only. It compares meaning; it does not answer questions or check facts. Each passage is read up to about 200 words.',
        'Search covers up to 128 passages or 64,000 characters with a question of up to 800 characters. Text similarity compares two passages of up to 800 characters each. Scores show closeness, not certainty.',
        'PDF search reads PDFs that contain text, up to 25 pages and 8 MiB. Scanned pages without a text layer are not read. Text and Markdown files must be UTF-8.',
        'Tested in desktop browsers. Works offline after the one-time model download.',
      ],
      seo: { title: `${tool.title} | Kitolune`, description, canonicalPath: tool.route },
    }) satisfies ToolDefinition,
);
