import { toolMetadata } from '@/lib/seo-metadata';
import { getTool } from '@kitolune/tool-registry';
import { HeaderTool } from '@/components/header-tool';
import { ToolPageFrame } from '@/components/tool-page-frame';

const tool = getTool('pdf-add-date')!;
export const metadata = toolMetadata(tool);

export default function AddDateToPdf() {
  return (
    <ToolPageFrame tool={tool} intro={tool.seo.description}>
      <HeaderTool dateStamp limitations={tool.limitations} />
    </ToolPageFrame>
  );
}
