import type { Metadata } from 'next';
import { tools } from '@kitolune/tool-registry';
import { notFound } from 'next/navigation';
import { ToolPageFrame } from '@/components/tool-page-frame';
import { ToolBody } from '@/components/tool-body';
const entries = tools.filter(
  (tool) => tool.route.startsWith('/business/') && tool.status === 'implemented',
);
export function generateStaticParams() {
  return entries.map((tool) => ({ slug: tool.id }));
}
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = entries.find((item) => item.id === slug);
  return {
    title: { absolute: tool?.seo.title ?? 'Kitolune' },
    description: tool?.seo.description,
    robots: { index: false, follow: false },
  };
}
export default async function BusinessPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = entries.find((item) => item.id === slug);
  if (!tool) notFound();
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <ToolBody
        category={tool.category}
        id={tool.id}
        limitations={tool.limitations}
        parameters={tool.parameters}
      />
    </ToolPageFrame>
  );
}
