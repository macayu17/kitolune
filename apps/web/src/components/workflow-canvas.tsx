'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  MiniMap,
  Handle,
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
import {
  Copy,
  Download,
  FolderOpen,
  LayoutGrid,
  Maximize,
  Minus,
  Pencil,
  Plus,
  Trash2,
  Unlink,
} from 'lucide-react';
import type { WorkflowToolId, WorkflowV1, WorkflowStepState } from '@kitolune/processing-core';
import { connectionError, graphPositions } from '@/lib/workflow-graph';
import { workflowTools, workflowToolTitle } from '@/lib/workflow-templates';
import { artworkThumb, toolArtwork } from '@/lib/tool-artwork';
import { WorkflowContextMenu, type WorkflowMenuItem } from './workflow-context-menu';

const WORKFLOW_DRAG_TYPE = 'application/x-kitolune-step';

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

const WorkflowNode = memo(function WorkflowNode({ data, selected }: NodeProps<CardNode>) {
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
            <img src={artworkThumb(toolArtwork(data.toolId))} alt="" width={48} height={42} />
          ) : data.kind === 'input' ? (
            <FolderOpen size={22} />
          ) : (
            <Download size={22} />
          )}
        </span>
        <span className="workflow-node-text">
          <strong>{data.title}</strong>
          <small>{data.subtitle}</small>
        </span>
      </button>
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
});
const nodeTypes = { workflow: WorkflowNode };

// Pan and zoom update this control alone, so moving the canvas never rebuilds the graph.
function ZoomControls() {
  const { zoomIn, zoomOut, zoomTo } = useReactFlow();
  const { zoom } = useViewport();
  const percent = Math.round(zoom * 100);
  return (
    <>
      <button type="button" aria-label="Zoom out" onClick={() => void zoomOut({ duration: 120 })}>
        <Minus size={15} aria-hidden="true" />
      </button>
      <label className="workflow-zoom">
        <span className="sr-only">Canvas zoom</span>
        <select
          value={percent}
          onChange={(event) => void zoomTo(Number(event.target.value) / 100, { duration: 0 })}
        >
          {[...new Set([50, 75, 100, 115, 125, 150, 200, percent])]
            .sort((a, b) => a - b)
            .map((value) => (
              <option key={value} value={value}>
                {value}%
              </option>
            ))}
        </select>
      </label>
      <button type="button" aria-label="Zoom in" onClick={() => void zoomIn({ duration: 120 })}>
        <Plus size={15} aria-hidden="true" />
      </button>
    </>
  );
}

interface Props {
  workflow: WorkflowV1;
  states: Record<string, WorkflowStepState>;
  fileCount: number;
  selectedId?: string;
  disabled: boolean;
  onSelect: (id: string) => void;
  onConnect: (source: string, target: string) => void;
  onDisconnect: (source: string, target: string) => void;
  onAdd: (toolId: WorkflowToolId) => string | undefined;
  onRemove: (id: string) => void;
  onDuplicate: (id: string) => string | undefined;
  onClearInputs: (id: string) => void;
}

type MenuTarget = { x: number; y: number } & (
  { kind: 'pane' } | { kind: 'node'; id: string } | { kind: 'edge'; source: string; target: string }
);

// A step only gets a download once it can produce one, so adding a step adds one card.
function outputSteps(workflow: WorkflowV1) {
  return workflow.steps.filter(
    (step) =>
      step.inputFrom.length > 0 &&
      !workflow.steps.some((other) => other.inputFrom.includes(step.id)),
  );
}

function Canvas(props: Props) {
  const {
    workflow,
    disabled,
    selectedId,
    onSelect,
    onConnect,
    onDisconnect,
    onAdd,
    onRemove,
    onDuplicate,
    onClearInputs,
  } = props;
  const [nodes, setNodes] = useState<CardNode[]>([]);
  const [edgeId, setEdgeId] = useState<string | null>(null);
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const placed = useRef(new Map<string, { x: number; y: number }>());
  const { fitView, getNode, getViewport, screenToFlowPosition, setCenter } = useReactFlow<
    CardNode,
    Edge
  >();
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
  const edges = useMemo(() => {
    const items: Edge[] = workflow.steps.flatMap((step) => {
      const state = props.states[step.id] ?? 'waiting';
      return step.inputFrom.map((source, index) => ({
        id: `${source}:${step.id}`,
        source,
        target: step.id,
        label: step.inputFrom.length > 1 ? `${index + 1}` : undefined,
        labelBgPadding: [6, 3] as [number, number],
        labelBgBorderRadius: 8,
        className: `workflow-edge workflow-edge-${state}`,
        animated: state === 'running',
        selected: edgeId === `${source}:${step.id}`,
        ariaLabel: `${source === '$input' ? 'Your PDFs' : workflowToolTitle(workflow.steps.find((s) => s.id === source)!.toolId)} to ${workflowToolTitle(step.toolId)}, input ${index + 1}`,
      }));
    });
    for (const step of outputSteps(workflow)) {
      const state = props.states[step.id] ?? 'waiting';
      items.push({
        id: `${step.id}:$download`,
        source: step.id,
        target: `$download-${step.id}`,
        selectable: false,
        deletable: false,
        className: `workflow-edge workflow-edge-${state}`,
      });
    }
    return items;
  }, [workflow, props.states, edgeId]);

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
        position:
          (!reset && previous.find((node) => node.id === id)?.position) ||
          placed.current.get(id) ||
          position,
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
      for (const step of outputSteps(workflow))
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
  function addAt(toolId: WorkflowToolId, point?: { x: number; y: number }) {
    const id = onAdd(toolId);
    if (id && point) {
      const position = screenToFlowPosition(point);
      placed.current.set(id, { x: position.x - 104, y: position.y - 32 });
    }
  }
  function duplicate(id: string) {
    const copy = onDuplicate(id);
    const node = getNode(id);
    if (copy && node)
      placed.current.set(copy, { x: node.position.x + 32, y: node.position.y + 96 });
  }
  function menuItems(target: MenuTarget): WorkflowMenuItem[] {
    if (target.kind === 'edge')
      return [
        {
          label: 'Remove connection',
          icon: <Unlink size={15} />,
          danger: true,
          disabled,
          onSelect: () => onDisconnect(target.source, target.target),
        },
      ];
    if (target.kind === 'pane')
      return [
        { heading: 'Add a step here' },
        ...workflowTools.map((id) => ({
          label: workflowToolTitle(id),
          icon: <img src={artworkThumb(toolArtwork(id))} alt="" width={18} height={16} />,
          disabled,
          onSelect: () => addAt(id, target),
        })),
        { heading: 'Canvas' },
        {
          label: 'Fit to screen',
          icon: <Maximize size={15} />,
          onSelect: () => void fitView({ padding: 0.16, maxZoom: 1.15, duration: 160 }),
        },
        { label: 'Arrange steps', icon: <LayoutGrid size={15} />, onSelect: arrange },
      ];
    const { id } = target;
    if (id === '$input')
      return [
        {
          label: 'Choose PDFs',
          icon: <FolderOpen size={15} />,
          onSelect: () => onSelect(id),
        },
      ];
    if (id.startsWith('$download-'))
      return [
        { label: 'View downloads', icon: <Download size={15} />, onSelect: () => onSelect(id) },
      ];
    const step = workflow.steps.find((item) => item.id === id);
    return [
      { label: 'Edit settings', icon: <Pencil size={15} />, onSelect: () => onSelect(id) },
      {
        label: 'Duplicate step',
        icon: <Copy size={15} />,
        disabled,
        onSelect: () => duplicate(id),
      },
      {
        label: 'Disconnect inputs',
        icon: <Unlink size={15} />,
        disabled: disabled || !step?.inputFrom.length,
        onSelect: () => onClearInputs(id),
      },
      {
        label: 'Delete step',
        icon: <Trash2 size={15} />,
        hint: 'Del',
        danger: true,
        disabled,
        onSelect: () => onRemove(id),
      },
    ];
  }
  function onStageKey(event: React.KeyboardEvent) {
    if (disabled || !['Delete', 'Backspace'].includes(event.key)) return;
    if ((event.target as HTMLElement).closest('input, select, textarea, [role=menu]')) return;
    if (selectedEdge) {
      onDisconnect(selectedEdge.source, selectedEdge.target);
      setEdgeId(null);
    } else if (selectedId && workflow.steps.some((step) => step.id === selectedId)) {
      onRemove(selectedId);
    }
  }
  function arrange() {
    placed.current.clear();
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
      <div
        className="workflow-canvas-stage"
        ref={stage}
        onKeyDown={onStageKey}
        onDragOver={(event) => {
          if (disabled || !event.dataTransfer.types.includes(WORKFLOW_DRAG_TYPE)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'copy';
        }}
        onDrop={(event) => {
          const toolId = event.dataTransfer.getData(WORKFLOW_DRAG_TYPE) as WorkflowToolId;
          if (disabled || !workflowTools.includes(toolId)) return;
          event.preventDefault();
          addAt(toolId, { x: event.clientX, y: event.clientY });
        }}
      >
        <div className="workflow-canvas-overview" aria-label="Graph overview">
          <span className="workflow-local-dot" aria-hidden="true" /> On this device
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
          onNodeContextMenu={(event, node) => {
            event.preventDefault();
            if (node.id !== '$input' && !node.id.startsWith('$download-')) onSelect(node.id);
            setMenu({ kind: 'node', id: node.id, x: event.clientX, y: event.clientY });
          }}
          onEdgeContextMenu={(event, edge) => {
            event.preventDefault();
            if (edge.id.endsWith(':$download')) return;
            setEdgeId(edge.id);
            setMenu({
              kind: 'edge',
              source: edge.source,
              target: edge.target,
              x: event.clientX,
              y: event.clientY,
            });
          }}
          onPaneContextMenu={(event) => {
            event.preventDefault();
            setMenu({ kind: 'pane', x: event.clientX, y: event.clientY });
          }}
          nodesDraggable={!disabled}
          nodesConnectable={!disabled}
          edgesReconnectable={false}
          deleteKeyCode={null}
          minZoom={0.25}
          maxZoom={2}
          zoomOnScroll={false}
          panOnScroll
          preventScrolling
          aria-label="PDF workflow node editor"
        >
          <Background variant={BackgroundVariant.Dots} gap={24} size={1.2} />
          <MiniMap
            pannable
            zoomable
            nodeBorderRadius={8}
            nodeColor="var(--accent-soft)"
            nodeStrokeColor="var(--accent)"
            maskColor="var(--workflow-map-mask)"
          />
        </ReactFlow>
        {!workflow.steps.length ? (
          <div className="workflow-canvas-empty">
            Build your workflow
            <small>Add a step, then draw a line from Your PDFs to it.</small>
          </div>
        ) : null}
      </div>
      <div className="workflow-canvas-footer">
        <ZoomControls />
        <button
          type="button"
          onClick={() => void fitView({ padding: 0.16, maxZoom: 1.15, duration: 0 })}
        >
          Fit
        </button>
        <button type="button" onClick={arrange} disabled={!nodes.length}>
          Arrange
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
      {menu ? (
        <WorkflowContextMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu)}
          onClose={() => setMenu(null)}
        />
      ) : null}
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
