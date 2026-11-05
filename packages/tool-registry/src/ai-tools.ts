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
        'English sentence embeddings, not a generative answer or factual-verification model. The model reads at most 256 tokens per passage.',
        'Up to 128 source passages / 64,000 characters and an 800-character query, or two 800-character passages. Similarity scores are not confidence probabilities.',
        'PDF search supports text-layer PDFs up to 25 pages / 8 MiB, requires the PDF packs and worker canvas support; scanned pages need OCR. TXT/Markdown require UTF-8.',
        'Physical phones and real Safari remain unverified. Desktop WASM uses one thread. Offline reload requires service-worker support; Windows WebKit offline remains unverified.',
      ],
      seo: { title: `${tool.title} | Kitolune`, description, canonicalPath: tool.route },
    }) satisfies ToolDefinition,
);
