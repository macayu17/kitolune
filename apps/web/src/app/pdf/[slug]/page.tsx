import { notFound } from 'next/navigation';
import { toolMetadata } from '@/lib/seo-metadata';
import type { Metadata } from 'next';
import { tools, hasToolRoute } from '@kitolune/tool-registry';
import { ToolBody } from '@/components/tool-body';
import { ToolPageFrame } from '@/components/tool-page-frame';

const extra = new Set([
  'pdf-metadata',
  'pdf-page-size',
  'pdf-word-count',
  'pdf-font-inspector',
  'pdf-outline',
  'pdf-margins',
  'booklet-pdf',
  'alternate-mix-pdf',
  'sign-pdf',
  'flatten-pdf',
  'insert-blank-pdf',
  'remove-blank-pdf-pages',
  'split-pdf-by-size',
  'pdf-grayscale-preview',
  'compare-pdfs',
  'compress-pdf',
  'repair-pdf',
  'edit-pdf-info',
  'pdf-to-markdown',
  'png-to-pdf',
  'jpg-to-pdf',
  'webp-to-pdf',
  'pdf-to-png',
  'pdf-to-jpg',
  'invoice-pdf',
  'pdf-to-html',
  'pdf-to-word',
  'local-pdf-summary',
  'markdown-to-pdf',
  'html-to-pdf',
  'csv-to-pdf',
  'fill-pdf-form',
  'ocr-pdf',
]);

export function generateStaticParams() {
  return tools
    .filter((tool) => extra.has(tool.id) && hasToolRoute(tool))
    .map((tool) => ({ slug: tool.route.split('/').filter(Boolean).pop()! }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/pdf/${slug}/`);
  return toolMetadata(tool);
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/pdf/${slug}/`);
  if (!tool || !hasToolRoute(tool)) notFound();
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <ToolBody
        category="pdf"
        id={tool.id}
        limitations={tool.limitations}
        outputMime={tool.outputMime[0]}
        parameters={tool.parameters}
      />
    </ToolPageFrame>
  );
}
