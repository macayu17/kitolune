'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  applyNodeChanges,
  useReactFlow,
  useNodesInitialized,
  useViewport,
  type Node,
  type NodeProps,
  type Edge,
  type NodeChange,
  type Connection,
} from '@xyflow/react';
import { Download, FolderOpen, LayoutGrid } from 'lucide-react';
import type { WorkflowV1, WorkflowStepState } from '@kitolune/processing-core';
import { connectionError, graphPositions } from '@/lib/workflow-graph';
import { workflowToolTitle } from '@/lib/workflow-templates';
import { toolArtwork } from '@/lib/tool-artwork';

type CardNode = Node<
  {
    title: string;
    subtitle: string;
    toolId?: string;
    kind: 'input' | 'operation' | 'output';
    state: string;
    locked: boolean;
    onSelect: () => void;
  },
  'workflow'
>;

function WorkflowNode({ data, selected }: NodeProps<CardNode>) {
  return (
    <div
      className="workflow-node"
      data-kind={data.kind}
      data-state={data.state}
      data-selected={selected}
    >
      {data.kind !== 'input' ? (
        <Handle
          type="target"
          role="group"
          position={Position.Left}
          isConnectable={data.kind === 'operation' && !data.locked}
          aria-label={`Input to ${data.title}`}
        />
      ) : null}
      <button
        type="button"
        className="nopan workflow-node-body"
        onClick={data.onSelect}
        data-tooltip={
          data.kind === 'operation'
            ? `Edit ${data.title} settings`
            : data.kind === 'input'
              ? 'Choose PDFs'
              : 'View downloads'
        }
      >
        <span className="workflow-node-icon" aria-hidden="true">
          {data.toolId ? (
            <img src={toolArtwork(data.toolId)} alt="" width={48} height={42} />
          ) : data.kind === 'input' ? (
            <FolderOpen size={22} />
          ) : (
            <Download size={22} />
          )}
        </span>
        <span>
          <strong>{data.title}</strong>
          <small>{data.subtitle}</small>
        </span>
      </button>
      <div className="workflow-node-ports">
        <span>
          {data.kind === 'input'
            ? 'LOCAL FILES'
            : data.kind === 'output'
              ? 'SAVE WHEN READY'
              : 'PDF IN'}
        </span>
        <span>
          {data.kind === 'operation' ? (data.toolId === 'split-pdf' ? 'PDF / ZIP' : 'PDF OUT') : ''}
        </span>
      </div>
      {data.kind !== 'output' ? (
        <Handle
          type="source"
          role="group"
          position={Position.Right}
          isConnectable={!data.locked && data.toolId !== 'split-pdf'}
          aria-label={`Output from ${data.title}`}
        />
      ) : null}
    </div>
  );
}
const nodeTypes = { workflow: WorkflowNode };

interface Props {
  workflow: WorkflowV1;
  states: Record<string, WorkflowStepState>;
  fileCount: number;
  selectedId?: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onConnect: (source: string, target: string) => void;
  onDisconnect: (source: string, target: string) => void;
}

function Canvas(props: Props) {
  const { workflow, disabled, selectedId, onSelect, onConnect, onDisconnect } = props;
  const [nodes, setNodes] = useState<CardNode[]>([]);
  const [edgeId, setEdgeId] = useState<string | null>(null);
  const { fitView, getNode, getViewport, setCenter, zoomTo } = useReactFlow<CardNode, Edge>();
  const { zoom } = useViewport();
  const stage = useRef<HTMLDivElement>(null);
  const overview = useRef<{ recipe: string; shape: string } | null>(null);
  const initialized = useNodesInitialized();
  const shape = nodes.map((node) => node.id).join('|');
  useEffect(() => {
    if (!initialized) return;
    const previous = overview.current;
    // The draft gains a persistent ID on its first addition, not a new viewport.
    const firstAddition = previous?.recipe === 'workflow-draft' && workflow.steps.length === 1;
    if (!previous || (previous.recipe !== workflow.id && !firstAddition)) {
      void fitView({ padding: 0.16, minZoom: 0.75, maxZoom: 1.15, duration: 0 });
    } else if (
      previous.shape !== shape &&
      selectedId &&
      !previous.shape.split('|').includes(selectedId)
    ) {
      const node = getNode(selectedId);
      const bounds = stage.current?.getBoundingClientRect();
      if (node && bounds) {
        const view = getViewport();
        const width = node.measured?.width ?? 220;
        const height = node.measured?.height ?? 120;
        const left = node.position.x * view.zoom + view.x;
        const top = node.position.y * view.zoom + view.y;
        if (
          left < 24 ||
          top < 24 ||
          left + width * view.zoom > bounds.width - 24 ||
          top + height * view.zoom > bounds.height - 24
        )
          void setCenter(node.position.x + width / 2, node.position.y + height / 2, {
            zoom: view.zoom,
            duration: 0,
          });
      }
    }
    overview.current = { recipe: workflow.id, shape };
  }, [
    initialized,
    shape,
    workflow.id,
    workflow.steps.length,
    selectedId,
    fitView,
    getNode,
    getViewport,
    setCenter,
  ]);
  const graphId = useRef(workflow.id);
  const layouts = graphPositions(workflow);
  const terminals = workflow.steps.filter(
    (step) => !workflow.steps.some((other) => other.inputFrom.includes(step.id)),
  );
  const edges: Edge[] = workflow.steps.flatMap((step) =>
    step.inputFrom.map((source, index) => ({
      id: `${source}:${step.id}`,
      source,
      target: step.id,
      label: step.inputFrom.length > 1 ? `${index + 1}` : undefined,
      className: `workflow-edge workflow-edge-${props.states[step.id] ?? 'waiting'}`,
      markerEnd: { type: MarkerType.ArrowClosed },
      selected: edgeId === `${source}:${step.id}`,
      ariaLabel: `${source === '$input' ? 'Your PDFs' : workflowToolTitle(workflow.steps.find((s) => s.id === source)!.toolId)} to ${workflowToolTitle(step.toolId)}, input ${index + 1}`,
    })),
  );
  for (const step of terminals)
    edges.push({
      id: `${step.id}:$download`,
      source: step.id,
      target: `$download-${step.id}`,
      selectable: false,
      deletable: false,
      className: `workflow-edge workflow-edge-${props.states[step.id] ?? 'waiting'}`,
      markerEnd: { type: MarkerType.ArrowClosed },
    });

  useEffect(() => {
    const reset = graphId.current !== workflow.id;
    graphId.current = workflow.id;
    const positions = graphPositions(workflow);
    setNodes((previous) => {
      const card = (
        id: string,
        title: string,
        subtitle: string,
        kind: CardNode['data']['kind'],
        position: { x: number; y: number },
        toolId?: string,
      ): CardNode => ({
        id,
        type: 'workflow',
        ariaRole: 'group',
        position: (!reset && previous.find((node) => node.id === id)?.position) || position,
        selected: selectedId === id,
        draggable: !disabled,
        connectable: !disabled,
        data: {
          title,
          subtitle,
          kind,
          toolId,
          state: props.states[id] ?? props.states[id.replace('$download-', '')] ?? 'waiting',
          locked: disabled,
          onSelect: () => onSelect(id),
        },
      });
      const items = [
        card(
          '$input',
          'Your PDFs',
          `${props.fileCount} ${props.fileCount === 1 ? 'file' : 'files'} · on this device`,
          'input',
          positions.$input!,
        ),
      ];
      for (const step of workflow.steps)
        items.push(
          card(
            step.id,
            workflowToolTitle(step.toolId),
            props.states[step.id] ??
              (step.inputFrom.length ? 'Connected · not run' : 'Connect an input'),
            'operation',
            positions[step.id]!,
            step.toolId,
          ),
        );
      const terminalSteps = workflow.steps.filter(
        (step) => !workflow.steps.some((other) => other.inputFrom.includes(step.id)),
      );
      for (const step of terminalSteps)
        items.push(
          card(
            `$download-${step.id}`,
            'Download',
            'After a successful run',
            'output',
            positions[`$download-${step.id}`]!,
          ),
        );
      return items;
    });
  }, [workflow, selectedId, props.states, props.fileCount, disabled, onSelect]);

  const selectedEdge = edges.find((edge) => edge.id === edgeId && !edge.id.endsWith(':$download'));
  function connect(connection: Connection) {
    if (!disabled && connection.source && connection.target)
      onConnect(connection.source, connection.target);
  }
  function arrange() {
    setNodes((previous) =>
      previous.map((node) => ({
        ...node,
        position: layouts[node.id]!,
      })),
    );
    requestAnimationFrame(() => void fitView({ padding: 0.15, duration: 0 }));
  }
  return (
    <section className="workflow-canvas-panel" aria-label="Connected workflow canvas">
      <div className="workflow-canvas-stage" ref={stage}>
        <div className="workflow-canvas-overview" aria-label="Graph overview">
          <span className="workflow-local-dot" aria-hidden="true" /> Local workflow
          <span>
            {workflow.steps.length} steps ·{' '}
            {workflow.steps.reduce((count, step) => count + step.inputFrom.length, 0)} connections
          </span>
        </div>
        <ReactFlow<CardNode, Edge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={(changes: NodeChange<CardNode>[]) =>
            setNodes((current) =>
              applyNodeChanges(
                changes.filter((change) => change.type !== 'remove'),
                current,
              ),
            )
          }
          onConnect={connect}
          isValidConnection={(connection) =>
            !disabled && !connectionError(workflow, connection.source, connection.target)
          }
          onEdgeClick={(_event, edge) => setEdgeId(edge.id)}
          onPaneClick={() => setEdgeId(null)}
          nodesDraggable={!disabled}
          nodesConnectable={!disabled}
          edgesReconnectable={false}
          deleteKeyCode={null}
          minZoom={0.25}
          maxZoom={2}
          zoomOnScroll={false}
          panOnScroll
          preventScrolling
          defaultEdgeOptions={{ type: 'smoothstep' }}
          aria-label="PDF workflow node editor"
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
          <Controls showInteractive={false} showFitView={false} position="bottom-left" />
          <MiniMap
            pannable
            zoomable
            nodeColor="var(--accent)"
            maskColor="var(--workflow-map-mask)"
          />
        </ReactFlow>
        {!workflow.steps.length ? (
          <div className="workflow-canvas-empty">
            Make room for your next step.
            <small>Add an operation, then connect its input to Your PDFs.</small>
          </div>
        ) : null}
      </div>
      <div className="workflow-canvas-footer">
        <span>Drag from an output dot to an input dot. Select a node to edit.</span>
        <label className="workflow-zoom">
          <span className="sr-only">Canvas zoom</span>
          <select
            value={Math.round(zoom * 100)}
            onChange={(event) => void zoomTo(Number(event.target.value) / 100, { duration: 0 })}
          >
            {[...new Set([50, 75, 100, 115, 125, 150, 200, Math.round(zoom * 100)])]
              .sort((a, b) => a - b)
              .map((value) => (
                <option key={value} value={value}>
                  {value}%
                </option>
              ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => void fitView({ padding: 0.16, maxZoom: 1.15, duration: 0 })}
        >
          Fit
        </button>
        <button type="button" onClick={arrange} disabled={!nodes.length}>
          <LayoutGrid size={15} aria-hidden="true" /> Arrange
        </button>
        {selectedEdge ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onDisconnect(selectedEdge.source, selectedEdge.target);
              setEdgeId(null);
            }}
          >
            Remove connection
          </button>
        ) : null}
      </div>
    </section>
  );
}

export default function WorkflowCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}
