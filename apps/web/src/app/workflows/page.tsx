import type { Metadata } from 'next';
import { WorkflowBuilder } from '@/components/workflow-builder';
import './workflows.css';

export const metadata: Metadata = {
  title: 'Private PDF workflow builder',
  description:
    'Build reusable PDF workflows with local processing, step progress, cancellation and explicit downloads.',
  robots: { index: false, follow: false },
};

export default function WorkflowsPage() {
  return (
    <main className="workflow-page">
      <WorkflowBuilder />
    </main>
  );
}
