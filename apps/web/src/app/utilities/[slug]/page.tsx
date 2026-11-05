import type { Metadata } from 'next';
import { tools } from '@kitolune/tool-registry';
import { ToolBody } from '@/components/tool-body';
import { ToolPageFrame } from '@/components/tool-page-frame';

export function generateStaticParams() {
  return tools
    .filter((tool) => tool.route.startsWith('/utilities/') && tool.status === 'implemented')
    .map((tool) => ({ slug: tool.route.split('/').filter(Boolean).pop()! }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/utilities/${slug}/`);
  return {
    title: { absolute: tool?.seo.title ?? 'Kitolune' },
    description: tool?.seo.description,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = tools.find((item) => item.route === `/utilities/${slug}/`);
  if (!tool) return null;
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <ToolBody
        category="utilities"
        id={tool.id}
        limitations={tool.limitations}
        outputMime={tool.outputMime[0]}
        parameters={tool.parameters}
      />
    </ToolPageFrame>
  );
}
