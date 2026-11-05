import type { Metadata } from 'next';
import { tools } from '@kitolune/tool-registry';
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
]);

export function generateStaticParams() {
  return tools
    .filter((tool) => extra.has(tool.id))
    .map((tool) => ({ slug: tool.route.split('/').filter(Boolean).pop()! }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/pdf/${slug}/`);
  return {
    title: { absolute: tool?.seo.title ?? 'Kitolune' },
    description: tool?.seo.description,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/pdf/${slug}/`);
  if (!tool) return null;
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <ToolBody
        category="pdf"
        id={tool.id}
        limitations={tool.limitations}
        outputMime={tool.outputMime[0]} parameters={tool.parameters}
      />
    </ToolPageFrame>
  );
}
