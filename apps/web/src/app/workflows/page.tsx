import { toolMetadata } from '@/lib/seo-metadata';
import { getTool } from '@kitolune/tool-registry';
import type { Metadata } from 'next';
import { WorkflowBuilder } from '@/components/workflow-builder';
import './workflows.css';

export const metadata: Metadata = toolMetadata(getTool('workflow-builder'));

export default function WorkflowsPage() {
  return (
    <main className="workflow-page">
      <WorkflowBuilder />
    </main>
  );
}
