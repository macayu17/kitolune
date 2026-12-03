import { toolMetadata } from '@/lib/seo-metadata';
import { getTool } from '@kitolune/tool-registry';
import { RangeTool } from '@/components/range-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-extract-odd-even')!;
export const metadata = toolMetadata(tool);

export default function ExtractAlternatingPages() {
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <RangeTool kind="extract" alternating limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
