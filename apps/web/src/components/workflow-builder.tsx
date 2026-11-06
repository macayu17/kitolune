'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { Button, useClientReady } from '@kitolune/ui';
import {
  exportWorkflowRecipe,
  importWorkflowRecipe,
  parseWorkflow,
  workflowExecutionOrder,
  WORKFLOW_LIMITS,
  type WorkflowV1,
  type WorkflowStep,
  type WorkflowStepState,
  type WorkflowToolId,
} from '@kitolune/processing-core';
import type { OfflinePack } from '@kitolune/offline-manager';
import { Download, FolderOpen, Plus, Save, Upload } from 'lucide-react';
import { ThemeToggle } from './theme-toggle';
import { HoverRows } from './hover-rows';
import { WorkflowPalette } from './workflow-palette';
import { FileDropzone } from './local-file-drop';
import { OrderMoves } from './order-moves';
import { WorkflowStepOptions } from './workflow-step-options';
import { runPdfWorkflow } from '@/lib/workflow-pdf';
import {
  chainSteps,
  isLinearWorkflow,
  newWorkflowStep,
  templateWorkflow,
  workflowTemplates,
  workflowTools,
  workflowToolTitle,
} from '@/lib/workflow-templates';
import {
  readSavedWorkflows,
  removeSavedWorkflow,
  saveWorkflowOnDevice,
} from '@/lib/workflow-storage';
import { installAssets, packCacheName, readOfflineManifest, verifyCache } from '@/lib/studio-pack';
import {
  connectSteps,
  connectionError,
  disconnectSteps,
  removeGraphStep,
} from '@/lib/workflow-graph';

const WorkflowCanvas = dynamic(() => import('./workflow-canvas'), {
  ssr: false,
  loading: () => <div className="workflow-canvas-loading">Opening the local workflow canvas…</div>,
});

type Download = { url: string; name: string };
const size = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(1)} KiB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MiB`;
const initial: WorkflowV1 = {
  schemaVersion: 1,
  id: 'workflow-draft',
  name: 'My workflow',
  steps: [],
};

export function WorkflowBuilder() {
  const ready = useClientReady();
  const [workflow, setWorkflow] = useState<WorkflowV1>(initial);
  const [view, setView] = useState<'canvas' | 'steps'>('canvas');
  const [selectedId, setSelectedId] = useState('$input');
  const [showSaved, setShowSaved] = useState(false);
  const [connectionSource, setConnectionSource] = useState('$input');
  const selectNode = useCallback((id: string) => {
    setSelectedId(id);
    setShowSaved(false);
  }, []);
  const [files, setFiles] = useState<File[]>([]);
  const [chosenTool, setChosenTool] = useState<WorkflowToolId>('rotate-pdf');
  const [phase, setPhase] = useState<'idle' | 'running' | 'preparing' | 'recipe'>('idle');
  const [states, setStates] = useState<Record<string, WorkflowStepState>>({});
  const [message, setMessage] = useState('Choose a preset or add your first step.');
  const [error, setError] = useState('');
  const [pack, setPack] = useState<OfflinePack | null>(null);
  const [packReady, setPackReady] = useState(false);
  const [checkingPack, setCheckingPack] = useState(true);
  const [saved, setSaved] = useState<WorkflowV1[]>([]);
  const [downloads, setDownloads] = useState<Download[]>([]);
  const [recipeDownload, setRecipeDownload] = useState<Download | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const alive = useRef(true);
  const downloadRef = useRef<Download[]>([]);
  const recipeRef = useRef<Download | null>(null);
  const busy = !ready || phase !== 'idle';
  const linear = isLinearWorkflow(workflow);
  const selectedStep =
    workflow.steps.find((step) => step.id === selectedId) ??
    (selectedId.startsWith('$') ? undefined : workflow.steps[0]);
  const validation = useMemo(() => {
    if (!workflow.steps.length)
      return { error: 'Add a step or choose a preset.', order: [] as WorkflowStep[] };
    const disconnected = workflow.steps.find((step) => !step.inputFrom.length);
    if (disconnected)
      return {
        error: `Connect an input to ${workflowToolTitle(disconnected.toolId)} before running.`,
        order: [] as WorkflowStep[],
      };
    try {
      return { error: '', order: workflowExecutionOrder(parseWorkflow(workflow)) };
    } catch (caught) {
      return {
        error: caught instanceof Error ? caught.message : 'Check the workflow settings.',
        order: [] as WorkflowStep[],
      };
    }
  }, [workflow]);

  function replaceDownloads(next: Download[]) {
    for (const item of downloadRef.current) URL.revokeObjectURL(item.url);
    downloadRef.current = next;
    setDownloads(next);
  }
  function replaceRecipe(next: Download | null) {
    if (recipeRef.current) URL.revokeObjectURL(recipeRef.current.url);
    recipeRef.current = next;
    setRecipeDownload(next);
  }
  function edit(next: WorkflowV1) {
    replaceDownloads([]);
    replaceRecipe(null);
    setStates({});
    setError('');
    setWorkflow(next);
    setMessage('Workflow changed. Run it on your originals when ready.');
  }

  useEffect(() => {
    alive.current = true;
    const refresh = async () => {
      try {
        const manifest = await readOfflineManifest();
        const required = manifest.packs.find((item) => item.id === 'merge-pdf');
        if (!required) throw new Error('The required local tools pack is missing from this build.');
        const installed = await verifyCache(packCacheName(required), required.assets);
        if (alive.current) {
          setPack(required);
          setPackReady(installed);
        }
      } catch (caught) {
        if (alive.current)
          setError(
            caught instanceof Error ? caught.message : 'Offline tools could not be checked.',
          );
      } finally {
        if (alive.current) setCheckingPack(false);
      }
    };
    void refresh();
    void readSavedWorkflows()
      .then((items) => {
        if (alive.current) setSaved(items);
      })
      .catch((caught: unknown) => {
        if (alive.current)
          setError(caught instanceof Error ? caught.message : 'Saved recipes could not be read.');
      });
    navigator.serviceWorker?.addEventListener('controllerchange', refresh);
    return () => {
      alive.current = false;
      generation.current++;
      abortRef.current?.abort();
      navigator.serviceWorker?.removeEventListener('controllerchange', refresh);
      for (const item of downloadRef.current) URL.revokeObjectURL(item.url);
      if (recipeRef.current) URL.revokeObjectURL(recipeRef.current.url);
    };
  }, []);

  async function prepare() {
    if (!pack || busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase('preparing');
    setError('');
    try {
      await installAssets(
        packCacheName(pack),
        pack.assets,
        controller.signal,
        (completed, total) => {
          if (alive.current) setMessage(`Preparing tools: ${size(completed)} of ${size(total)}.`);
        },
      );
      const verified = await verifyCache(packCacheName(pack), pack.assets);
      if (controller.signal.aborted) throw new Error('Tool preparation cancelled.');
      if (!verified) throw new Error('The local tools pack failed verification.');
      if (alive.current) {
        setPackReady(true);
        setMessage('Local tools verified. Workflows can run offline on this device.');
      }
    } catch (caught) {
      if (alive.current) {
        if (controller.signal.aborted)
          setMessage('Tool preparation cancelled. Your originals are unchanged.');
        else
          setError(caught instanceof Error ? caught.message : 'The tools could not be prepared.');
      }
    } finally {
      if (alive.current) {
        setPhase('idle');
        abortRef.current = null;
      }
    }
  }

  async function run() {
    if (busy || !packReady || validation.error || !files.length) return;
    const controller = new AbortController();
    abortRef.current = controller;
    const current = ++generation.current;
    replaceDownloads([]);
    setStates({});
    setError('');
    setPhase('running');
    setMessage('Running locally. Your originals stay unchanged.');
    try {
      const result = await runPdfWorkflow(workflow, files, {
        signal: controller.signal,
        onStep: ({ stepId, state }) => {
          if (alive.current && current === generation.current)
            setStates((previous) => ({ ...previous, [stepId]: state }));
        },
      });
      if (!alive.current || controller.signal.aborted || current !== generation.current) return;
      const prepared: Download[] = [];
      try {
        for (const [index, file] of result.entries())
          prepared.push({
            url: URL.createObjectURL(file),
            name: `${String(index + 1).padStart(2, '0')}-${file.name}`,
          });
      } catch (caught) {
        for (const item of prepared) URL.revokeObjectURL(item.url);
        throw caught;
      }
      replaceDownloads(prepared);
      setMessage(
        `Workflow complete. ${result.length} ${result.length === 1 ? 'file is' : 'files are'} ready. Choose Download to save.`,
      );
    } catch (caught) {
      if (alive.current && current === generation.current) {
        if (controller.signal.aborted)
          setMessage('Workflow cancelled. Your originals are unchanged.');
        else {
          setError(caught instanceof Error ? caught.message : 'The workflow could not finish.');
          setMessage(
            'Workflow stopped. No partial result is offered. You can edit the recipe and retry.',
          );
        }
      }
    } finally {
      if (alive.current && current === generation.current) {
        setPhase('idle');
        abortRef.current = null;
      }
    }
  }

  async function recipeAction(action: () => Promise<void>) {
    if (busy) return;
    setPhase('recipe');
    setError('');
    try {
      await action();
    } catch (caught) {
      if (alive.current)
        setError(
          caught instanceof Error ? caught.message : 'The recipe could not be saved or imported.',
        );
    } finally {
      if (alive.current) setPhase('idle');
    }
  }
  function moveStep(index: number, direction: -1 | 1) {
    const steps = [...workflow.steps];
    [steps[index], steps[index + direction]] = [steps[index + direction]!, steps[index]!];
    edit({ ...workflow, steps: chainSteps(steps) });
  }
  function moveFile(index: number, direction: -1 | 1) {
    const next = [...files];
    [next[index], next[index + direction]] = [next[index + direction]!, next[index]!];
    replaceDownloads([]);
    setStates({});
    setFiles(next);
  }
  function connect(source: string, target: string) {
    if (busy) return;
    try {
      edit(connectSteps(workflow, source, target));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'These nodes cannot connect.');
    }
  }
  function removeStep(id: string) {
    if (busy) return;
    edit(removeGraphStep(workflow, id));
    setSelectedId('$input');
  }
  function clearInputs(id: string) {
    if (busy) return;
    edit({
      ...workflow,
      steps: workflow.steps.map((step) => (step.id === id ? { ...step, inputFrom: [] } : step)),
    });
  }
  function duplicateStep(id: string) {
    const source = workflow.steps.find((step) => step.id === id);
    if (busy || !source || workflow.steps.length >= WORKFLOW_LIMITS.steps) return undefined;
    const step = { ...source, id: crypto.randomUUID(), options: { ...source.options } };
    edit({ ...workflow, steps: [...workflow.steps, step as WorkflowStep] });
    setSelectedId(step.id);
    return step.id;
  }
  function addNode(toolId: WorkflowToolId) {
    if (busy || workflow.steps.length >= WORKFLOW_LIMITS.steps) return undefined;
    const step = newWorkflowStep(toolId);
    step.inputFrom = view === 'canvas' || !linear ? [] : [workflow.steps.at(-1)?.id ?? '$input'];
    edit({
      ...workflow,
      id: workflow.id === initial.id ? crypto.randomUUID() : workflow.id,
      steps: [...workflow.steps, step],
    });
    setSelectedId(step.id);
    setShowSaved(false);
    return step.id;
  }
  const outputSelected = selectedId.startsWith('$download-');
  const completed = Object.values(states).filter((state) => state === 'done').length;

  return (
    <div className="workflow-builder" data-view={view}>
      <header className="workflow-workspace-toolbar">
        <a className="workflow-home" href="/" aria-label="Kitolune home">
          ←
        </a>
        <h1>Workflow builder</h1>
        <label className="workflow-field">
          Recipe name
          <input
            aria-label="Recipe name"
            value={workflow.name}
            maxLength={80}
            disabled={busy}
            onChange={(event) => edit({ ...workflow, name: event.target.value })}
          />
        </label>

        <label className="workflow-field workflow-preset-picker">
          <span className="sr-only">Workflow preset</span>
          <select
            aria-label="Workflow preset"
            value=""
            disabled={busy}
            onChange={(event) => {
              if (event.target.value) {
                edit(templateWorkflow(event.target.value));
                setSelectedId('$input');
                setShowSaved(false);
              }
            }}
          >
            <option value="">Choose a preset</option>
            {workflowTemplates.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.name}
              </option>
            ))}
          </select>
        </label>
        <div className="workflow-view-switch" role="group" aria-label="Workflow editor view">
          <Button
            variant="quiet"
            aria-pressed={view === 'canvas'}
            onClick={() => setView('canvas')}
          >
            Canvas view
          </Button>
          <Button variant="quiet" aria-pressed={view === 'steps'} onClick={() => setView('steps')}>
            Steps view
          </Button>
        </div>
        {!packReady ? (
          <Button
            variant="quiet"
            disabled={busy || !pack || checkingPack}
            onClick={() => void prepare()}
          >
            Prepare local tools
          </Button>
        ) : null}
        <div className="workflow-recipe-actions">
          <Button
            variant="quiet"
            aria-label="Save recipe on this device"
            data-tooltip="Save on this device"
            disabled={busy || Boolean(validation.error)}
            onClick={() =>
              void recipeAction(async () => {
                const next = await saveWorkflowOnDevice(workflow);
                if (alive.current) {
                  setSaved(next);
                  setMessage('Recipe saved on this device. No documents were saved with it.');
                }
              })
            }
          >
            <Save size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="quiet"
            aria-label="Export recipe"
            data-tooltip="Export recipe"
            disabled={busy || Boolean(validation.error)}
            onClick={() =>
              void recipeAction(async () => {
                const text = await exportWorkflowRecipe(workflow);
                if (alive.current) {
                  replaceRecipe({
                    url: URL.createObjectURL(new Blob([text], { type: 'application/json' })),
                    name: 'kitolune-workflow.json',
                  });
                  setMessage('Recipe export is ready. Choose Download recipe JSON.');
                }
              })
            }
          >
            <Download size={16} aria-hidden="true" />
          </Button>
          <label className="workflow-import" data-tooltip="Import recipe">
            <Upload size={16} aria-hidden="true" />
            <input
              type="file"
              aria-label="Import recipe"
              accept="application/json,.json"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file)
                  void recipeAction(async () => {
                    if (file.size > WORKFLOW_LIMITS.recipeBytes)
                      throw new Error('Workflow recipes are limited to 64 KiB.');
                    const imported = await importWorkflowRecipe(await file.text());
                    if (alive.current) {
                      edit(imported);
                      setMessage('Recipe imported. Add your PDFs to run it.');
                    }
                  });
              }}
            />
          </label>
          <Button
            variant="quiet"
            aria-label="Load"
            data-tooltip="Saved recipes"
            aria-pressed={showSaved}
            onClick={() => setShowSaved(!showSaved)}
          >
            <FolderOpen size={16} aria-hidden="true" />
          </Button>
          <Button
            variant="quiet"
            aria-label="New workflow"
            data-tooltip="New workflow"
            disabled={busy}
            onClick={() => {
              edit({ ...initial, id: crypto.randomUUID() });
              setSelectedId('$input');
              setShowSaved(false);
            }}
          >
            <Plus size={16} aria-hidden="true" />
          </Button>
        </div>
        <ThemeToggle />
        <div className="tool-actions">
          <Button
            disabled={
              busy ||
              !files.length ||
              !workflow.steps.length ||
              Boolean(validation.error) ||
              !packReady
            }
            onClick={() => void run()}
          >
            Run workflow
          </Button>
          {['running', 'preparing'].includes(phase) ? (
            <Button variant="danger" onClick={() => abortRef.current?.abort()}>
              Cancel workflow
            </Button>
          ) : null}
        </div>
      </header>
      <div className={view === 'canvas' ? 'workflow-studio-grid' : 'workflow-editor-grid'}>
        {view === 'canvas' ? (
          <>
            <WorkflowPalette
              disabled={busy || workflow.steps.length >= WORKFLOW_LIMITS.steps}
              onAdd={addNode}
              onInput={() => selectNode('$input')}
            />
            <WorkflowCanvas
              workflow={workflow}
              states={states}
              fileCount={files.length}
              disabled={busy}
              selectedId={selectedStep?.id ?? selectedId}
              onSelect={selectNode}
              onConnect={connect}
              onDisconnect={(source, target) => edit(disconnectSteps(workflow, source, target))}
              onAdd={addNode}
              onRemove={removeStep}
              onDuplicate={duplicateStep}
              onClearInputs={clearInputs}
            />
          </>
        ) : null}
        <aside className="workflow-inspector" aria-label="Workflow inspector">
          <nav className="workflow-inspector-tabs" aria-label="Inspector panels">
            <Button
              variant="quiet"
              aria-pressed={!showSaved && !selectedStep && !outputSelected}
              onClick={() => selectNode('$input')}
            >
              Inputs ({files.length})
            </Button>
            <Button
              variant="quiet"
              aria-pressed={!showSaved && Boolean(selectedStep)}
              disabled={!workflow.steps.length}
              onClick={() => selectNode(workflow.steps[0]!.id)}
            >
              Settings
            </Button>
          </nav>
          <section
            className="tool-panel workflow-input"
            hidden={view === 'canvas' && (showSaved || Boolean(selectedStep) || outputSelected)}
            aria-labelledby="workflow-files-title"
          >
            <h2 id="workflow-files-title">Your PDFs</h2>
            <FileDropzone
              label="Choose PDFs"
              description="Up to 20 PDFs. Files stay on this device."
              accept="application/pdf,.pdf"
              multiple
              disabled={busy}
              onFiles={(incoming) => {
                replaceDownloads([]);
                setStates({});
                setError('');
                setFiles(incoming);
              }}
            />
            {files.length ? (
              <>
                <p className="workflow-input-summary">
                  {files.length} files · {size(files.reduce((total, file) => total + file.size, 0))}
                </p>
                <ol className="workflow-files">
                  {files.map((file, index) => (
                    <li key={`${index}-${file.name}`}>
                      <div>
                        <span className="file-name">{file.name}</span>
                        <small>{size(file.size)}</small>
                      </div>
                      <OrderMoves
                        upLabel={`Move input ${index + 1} up`}
                        downLabel={`Move input ${index + 1} down`}
                        upDisabled={index === 0}
                        downDisabled={index === files.length - 1}
                        disabled={busy}
                        onUp={() => moveFile(index, -1)}
                        onDown={() => moveFile(index, 1)}
                      />
                      <Button
                        variant="quiet"
                        aria-label={`Remove input ${index + 1}`}
                        disabled={busy}
                        onClick={() => {
                          replaceDownloads([]);
                          setFiles(files.filter((_, item) => item !== index));
                          setStates({});
                        }}
                      >
                        Remove
                      </Button>
                    </li>
                  ))}
                </ol>
              </>
            ) : (
              <p className="workflow-help">
                Merge combines the incoming files in this order. Other steps process each PDF
                separately.
              </p>
            )}
            <div className="workflow-pack">
              <strong>
                {checkingPack
                  ? 'Checking local tools…'
                  : packReady
                    ? 'Tools ready on this device'
                    : 'Prepare the local tools'}
              </strong>
              <p>
                {pack
                  ? `${size(pack.expectedBytes)} of application code. No document content is downloaded or uploaded.`
                  : 'The build manifest lists the required static tool files.'}
              </p>
              <a href="/offline/">Offline setup</a>
            </div>
          </section>
          {view === 'canvas' && outputSelected && !showSaved ? (
            <section className="tool-panel workflow-output" aria-labelledby="workflow-output-title">
              <h2 id="workflow-output-title">Downloads</h2>
              <p className="workflow-help">
                {downloads.length
                  ? `${downloads.length} result files are ready. Choose a Download result link in the bottom bar to save.`
                  : 'Run the connected workflow first. Results appear in the bottom bar only after every step succeeds.'}
              </p>
              <p className="workflow-help">
                Your originals stay unchanged. Nothing downloads automatically.
              </p>
            </section>
          ) : null}
          <section
            className="tool-panel workflow-recipe"
            hidden={view === 'canvas' && (showSaved || !selectedStep)}
            aria-labelledby="workflow-recipe-title"
          >
            <h2 id="workflow-recipe-title">Step settings</h2>
            {!linear && view === 'steps' ? (
              <p className="workflow-help">
                Connections determine execution order. Use the input controls to edit branches;
                reorder arrows are available for linear recipes.
              </p>
            ) : null}
            {!workflow.steps.length ? (
              <div className="workflow-empty">Choose a preset above, or add a step below.</div>
            ) : (
              <ol className="workflow-steps">
                {workflow.steps
                  .map((step, index) => ({ step, index }))
                  .filter(({ step }) => view === 'steps' || step.id === selectedStep?.id)
                  .map(({ step, index }) => (
                    <li
                      key={step.id}
                      className="workflow-step"
                      data-state={states[step.id] ?? 'waiting'}
                    >
                      <div className="workflow-step-heading">
                        <span className="workflow-step-number" aria-hidden="true">
                          {index + 1}
                        </span>
                        <h3>{workflowToolTitle(step.toolId)}</h3>
                        <span className="workflow-step-state">{states[step.id] ?? 'waiting'}</span>
                      </div>
                      <div className="workflow-connections">
                        <p className="workflow-help">
                          Inputs run in the order listed. Merge keeps this order.
                        </p>
                        <ol>
                          {step.inputFrom.map((source, inputIndex) => (
                            <li key={source}>
                              <span>
                                {source === '$input'
                                  ? 'Your PDFs'
                                  : workflowToolTitle(
                                      workflow.steps.find((item) => item.id === source)!.toolId,
                                    )}
                              </span>
                              <button
                                type="button"
                                disabled={busy}
                                aria-label={`Disconnect input ${inputIndex + 1} from step ${index + 1}`}
                                onClick={() => edit(disconnectSteps(workflow, source, step.id))}
                              >
                                Disconnect
                              </button>
                            </li>
                          ))}
                        </ol>
                        <label className="workflow-field">
                          Connect input to step {index + 1}
                          <select
                            aria-label={`Input source for step ${index + 1}`}
                            value={connectionSource}
                            disabled={busy}
                            onChange={(event) => setConnectionSource(event.target.value)}
                          >
                            <option value="$input">Your PDFs</option>
                            {workflow.steps
                              .filter((item) => item.id !== step.id && item.toolId !== 'split-pdf')
                              .map((item, sourceIndex) => (
                                <option key={item.id} value={item.id}>
                                  {workflowToolTitle(item.toolId)} · {sourceIndex + 1}
                                </option>
                              ))}
                          </select>
                        </label>
                        <Button
                          variant="quiet"
                          disabled={busy}
                          onClick={() => connect(connectionSource, step.id)}
                        >
                          Connect input
                        </Button>
                        {connectionError(workflow, connectionSource, step.id) ? (
                          <p className="workflow-help">
                            {connectionError(workflow, connectionSource, step.id)}
                          </p>
                        ) : null}
                      </div>
                      <fieldset
                        disabled={busy}
                        aria-label={`Step ${index + 1}: ${workflowToolTitle(step.toolId)}`}
                      >
                        <WorkflowStepOptions
                          step={step}
                          onChange={(options) =>
                            edit({
                              ...workflow,
                              steps: workflow.steps.map((item) =>
                                item.id === step.id ? ({ ...item, options } as WorkflowStep) : item,
                              ),
                            })
                          }
                        />
                      </fieldset>
                      <div className="workflow-step-actions">
                        {view === 'steps' ? (
                          <OrderMoves
                            upLabel={`Move step ${index + 1} up`}
                            downLabel={`Move step ${index + 1} down`}
                            upDisabled={index === 0}
                            downDisabled={index === workflow.steps.length - 1}
                            disabled={busy || !linear}
                            onUp={() => moveStep(index, -1)}
                            onDown={() => moveStep(index, 1)}
                          />
                        ) : null}
                        <Button
                          variant="quiet"
                          disabled={busy}
                          aria-label={`Remove step ${index + 1}`}
                          onClick={() =>
                            edit({
                              ...workflow,
                              steps:
                                view === 'steps' && linear
                                  ? chainSteps(workflow.steps.filter((item) => item.id !== step.id))
                                  : removeGraphStep(workflow, step.id).steps,
                            })
                          }
                        >
                          Remove step
                        </Button>
                      </div>
                    </li>
                  ))}
              </ol>
            )}
            {view === 'steps' ? (
              <div className="workflow-add-step">
                <label className="workflow-field">
                  Next step
                  <select
                    aria-label="Next step"
                    value={chosenTool}
                    disabled={busy}
                    onChange={(event) => setChosenTool(event.target.value as WorkflowToolId)}
                  >
                    {workflowTools.map((id) => (
                      <option key={id} value={id}>
                        {workflowToolTitle(id)}
                      </option>
                    ))}
                  </select>
                </label>
                <Button
                  variant="quiet"
                  disabled={
                    busy ||
                    workflow.steps.length >= WORKFLOW_LIMITS.steps ||
                    workflow.steps.at(-1)?.toolId === 'split-pdf'
                  }
                  onClick={() => addNode(chosenTool)}
                >
                  Add step
                </Button>
              </div>
            ) : null}
            {view === 'canvas' && workflow.steps.length && !selectedStep ? (
              <p className="workflow-help">
                Select an operation node to edit its settings and connections.
              </p>
            ) : null}
            {validation.error && workflow.steps.length ? (
              <p role="alert" className="text-danger">
                {validation.error}
              </p>
            ) : null}
            <p className="workflow-help">
              {validation.order.length
                ? `Execution: ${validation.order.map((step) => workflowToolTitle(step.toolId)).join(' → ')}.`
                : 'Steps run in order. Use at most twelve steps.'}
            </p>
          </section>
          <section
            className="tool-panel workflow-saved"
            hidden={!showSaved}
            aria-labelledby="workflow-save-title"
          >
            <h2 id="workflow-save-title">Reuse this recipe</h2>
            <p className="workflow-help">
              Recipes contain step settings, including watermark text. They contain no PDFs,
              filenames, passwords or results. Saving on this device is optional.
            </p>
            {saved.length ? (
              <HoverRows changes={saved.map((item) => item.id).join()}>
                <ul className="workflow-saved-list">
                  {saved.map((item) => (
                    <li data-hover-row key={item.id}>
                      <Button
                        variant="quiet"
                        disabled={busy}
                        aria-label={`Load recipe ${item.name}`}
                        onClick={() => {
                          edit(item);
                          setShowSaved(false);
                          setSelectedId('$input');
                        }}
                      >
                        {item.name}
                      </Button>
                      <Button
                        variant="quiet"
                        disabled={busy}
                        aria-label={`Delete recipe ${item.name}`}
                        onClick={() =>
                          void recipeAction(async () => {
                            const next = await removeSavedWorkflow(item.id);
                            if (alive.current) {
                              setSaved(next);
                              setMessage('Saved recipe deleted. Your PDFs are unchanged.');
                            }
                          })
                        }
                      >
                        Delete
                      </Button>
                    </li>
                  ))}
                </ul>
              </HoverRows>
            ) : null}
            <Button
              variant="quiet"
              disabled={busy}
              onClick={() =>
                void recipeAction(async () => {
                  await removeSavedWorkflow();
                  if (alive.current) {
                    setSaved([]);
                    setMessage(
                      'Saved recipes cleared. Your documents and engine packs are unchanged.',
                    );
                  }
                })
              }
            >
              Clear saved recipes
            </Button>
          </section>
          <details className="merge-notes">
            <summary>Workflow limits and compatibility</summary>
            <ul>
              <li>
                PDF inputs only: up to 20 files, 32 MiB each and 64 MiB combined. Standalone tool
                limits apply at every step.
              </li>
              <li>
                Split must be last. Page ranges apply to the document produced by the previous step.
              </li>
              <li>
                Compression keeps the previous PDF when no smaller supported result is available.
              </li>
              <li>
                Copied page operations may not preserve document-level bookmarks, attachments, form
                behavior or digital-signature validity. Removing a page is not secure redaction.
              </li>
              <li>
                Encrypted PDFs, OCR, cloud AI and security operations are not supported by this
                workflow version.
              </li>
              <li>
                Temporary generated files are limited to 128 MiB. Physical mobile and real Safari
                verification remain open.
              </li>
              <li>
                Changing the recipe or file selection clears the prior download. Run again retries
                from the original selected files.
              </li>
              <li>
                Canvas positions are temporary. Saved recipes retain connections and step settings.
              </li>
            </ul>
          </details>
        </aside>
      </div>
      <section className="tool-action-bar workflow-run" aria-label="Workflow execution">
        <div className="tool-action-copy">
          <p role="status" aria-live="polite">
            {message}
          </p>
          {phase === 'running' ? (
            <progress
              value={completed}
              max={workflow.steps.length}
              aria-label="Workflow steps completed"
            />
          ) : null}
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
        </div>
        {downloads.length ? (
          <div className="workflow-downloads">
            {downloads.map((download, index) => (
              <a
                className="download-button"
                key={download.url}
                href={download.url}
                download={download.name}
              >
                Download result {index + 1}
              </a>
            ))}
          </div>
        ) : null}
      </section>
      {recipeDownload ? (
        <a
          className="download-button workflow-json-download"
          href={recipeDownload.url}
          download={recipeDownload.name}
        >
          Download recipe JSON
        </a>
      ) : null}
    </div>
  );
}
