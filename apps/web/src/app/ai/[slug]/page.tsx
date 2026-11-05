import type { Metadata } from 'next';
import { tools } from '@kitolune/tool-registry';
import { notFound } from 'next/navigation';
import { ToolPageFrame } from '@/components/tool-page-frame';
import { SemanticTool } from '@/components/semantic-tool';
import './semantic.css';
const entries = tools.filter((tool) => tool.engineId === 'local-embeddings');
export function generateStaticParams() {
  return entries.map((tool) => ({ slug: tool.route.split('/')[2]! }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = entries.find((tool) => tool.route === `/ai/${slug}/`);
  return {
    title: tool?.title,
    description: tool?.seo.description,
    robots: { index: false, follow: false },
  };
}
export default async function SemanticPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = entries.find((tool) => tool.route === `/ai/${slug}/`);
  if (!tool) notFound();
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <SemanticTool
        mode={tool.id === 'local-document-search' ? 'search' : 'similarity'}
        limitations={tool.limitations}
      />
    </ToolPageFrame>
  );
}
