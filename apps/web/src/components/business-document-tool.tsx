'use client';
import '../app/business-documents.css';

import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { Button, useClientReady } from '@kitolune/ui';
import {
  businessCurrencies,
  businessDocumentKinds,
  isQuantityOnlyDocument,
  hasDatedDocumentLines,
  calculateBusinessDocument,
  createMergeRunner,
  createOutputUrl,
  emptyBusinessDocument,
  JobError,
  parseBusinessDocument,
  validateBusinessDocumentForExport,
  type BusinessDocument,
  type BusinessDocumentKind,
  type OutputHandle,
} from '@kitolune/processing-core';
import { createMergeWorker } from '@/lib/merge-worker';
import { AdjustPreview } from './adjust-preview';
import { HoverRows } from './hover-rows';
import { OrderMoves } from './order-moves';

function Field({
  label,
  value,
  onChange,
  type = 'text',
  maxLength = 4000,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'textarea' | 'number' | 'date' | 'color';
  maxLength?: number;
}) {
  const id = useId();
  return (
    <div className="document-field">
      <label htmlFor={id}>{label}</label>
      {type === 'textarea' ? (
        <textarea
          id={id}
          rows={3}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <input
          id={id}
          type={type}
          step={type === 'number' ? 'any' : undefined}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </div>
  );
}

export function BusinessDocumentTool({
  kind,
  limitations,
}: {
  kind: BusinessDocumentKind;
  limitations: string[];
}) {
  const ready = useClientReady();
  const supportsPdfPreview = ready && typeof OffscreenCanvas !== 'undefined';
  const fieldId = useId();
  const [draft, setDraft] = useState(() => emptyBusinessDocument(kind, ''));
  const [tab, setTab] = useState<'document' | 'design'>('document');
  const [view, setView] = useState<'layout' | 'pdf'>('layout');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState(
    'Draft stays in this tab. Save a project to keep an editable copy.',
  );
  const [preview, setPreview] = useState<{ file: File; url: string; pages: number } | null>(null);
  const runner = useRef<ReturnType<typeof createMergeRunner> | null>(null);
  const pending = useRef<AbortController | null>(null);
  const output = useRef<OutputHandle | null>(null);
  const project = useRef<OutputHandle | null>(null);
  const importInput = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    const instance = createMergeRunner(createMergeWorker);
    runner.current = instance;
    const today = new Date();
    const date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    setDraft((previous) => ({
      ...previous,
      date,
      due: previous.kind === 'timesheet-generator' ? date : previous.due,
      items: previous.items.map((item) => ({ ...item, date })),
    }));
    return () => {
      pending.current?.abort();
      pending.current = null;
      output.current?.revoke();
      project.current?.revoke();
      instance.dispose();
      runner.current = null;
    };
  }, []);
  const clearOutput = () => {
    output.current?.revoke();
    output.current = null;
    setPreview(null);
    setView('layout');
    setError('');
  };
  const change = <K extends keyof BusinessDocument>(key: K, value: BusinessDocument[K]) => {
    clearOutput();
    setDraft((previous) => ({ ...previous, [key]: value }));
    setStatus('Draft changed. Generate a fresh PDF when ready.');
  };
  const updateItem = (index: number, key: keyof BusinessDocument['items'][number], value: string) =>
    change(
      'items',
      draft.items.map((item, row) => (row === index ? { ...item, [key]: value } : item)),
    );
  const moveItem = (index: number, offset: -1 | 1) => {
    const items = [...draft.items];
    [items[index], items[index + offset]] = [items[index + offset]!, items[index]!];
    change('items', items);
  };
  const create = async () => {
    if (!ready || pending.current || !runner.current) return;
    const controller = new AbortController();
    pending.current = controller;
    clearOutput();
    setBusy(true);
    setStatus('Creating PDF on this device…');
    try {
      const result = await runner.current.save(
        'invoice',
        [],
        { document: draft },
        {
          signal: controller.signal,
          onProgress(progress) {
            if (progress.phase === 'processing')
              setStatus(
                `Preparing item ${progress.completed ?? 0} of ${progress.total ?? draft.items.length}…`,
              );
          },
        },
      );
      if (controller.signal.aborted) {
        result.revoke();
        return;
      }
      output.current = result;
      setPreview({
        file: new File([result.blob], 'document-preview.pdf', { type: 'application/pdf' }),
        url: result.url,
        pages: result.pageCount,
      });
      setView(supportsPdfPreview ? 'pdf' : 'layout');
      setStatus(
        `${result.pageCount} PDF ${result.pageCount === 1 ? 'page' : 'pages'} ready. ${supportsPdfPreview ? 'Review the pages, then download.' : 'Page images are unavailable in this browser. The live layout and PDF download remain available.'}`,
      );
    } catch (caught) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setStatus('Cancelled. Your draft is unchanged.');
      else {
        setError(
          caught instanceof JobError
            ? caught.safeMessage
            : 'The document could not be created. Your draft is unchanged.',
        );
        setStatus('');
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };
  const saveProject = () => {
    try {
      const saved = parseBusinessDocument(draft);
      project.current?.revoke();
      project.current = createOutputUrl(
        new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' }),
      );
      const anchor = window.document.createElement('a');
      anchor.href = project.current.url;
      anchor.download = `kitolune-${kind}-project.json`;
      anchor.click();
      setStatus(
        'Editable project downloaded. It contains your document details; keep it somewhere you choose.',
      );
    } catch {
      setError('The project could not be saved. Your draft is unchanged.');
    }
  };
  const openProject = async (file: File | undefined) => {
    if (!file || !ready || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setStatus('Reading the local project…');
    try {
      if (file.size > 1024 * 1024) throw new Error('Projects can be at most 1 MiB.');
      const buffer = await file.arrayBuffer();
      if (controller.signal.aborted) throw new Error('Cancelled.');
      let json: unknown;
      try {
        json = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer));
      } catch {
        throw new Error('Choose a valid UTF-8 Kitolune JSON project.');
      }
      const parsed = parseBusinessDocument(json);
      if (parsed.kind !== kind)
        throw new Error(
          'Open this project in the matching document tool. The current draft was kept.',
        );
      clearOutput();
      setDraft(parsed);
      setStatus('Project opened on this device. Nothing was uploaded.');
    } catch (caught) {
      if (pending.current !== controller) return;
      if (controller.signal.aborted) setStatus('Cancelled. Your draft is unchanged.');
      else {
        setStatus('Project not opened. Your current draft is unchanged.');
        setError(
          caught instanceof Error && caught.message.length < 200
            ? caught.message
            : 'This project could not be read. Your draft is unchanged.',
        );
      }
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  };
  const labels = businessDocumentKinds[kind];
  const packed = isQuantityOnlyDocument(kind);
  const dated = hasDatedDocumentLines(kind);
  let totals: ReturnType<typeof calculateBusinessDocument> | null = null;
  try {
    totals = calculateBusinessDocument(draft);
  } catch {
    /* Incomplete drafts stay editable. Export validates all fields. */
  }
  const plain = (
    key:
      | 'number'
      | 'date'
      | 'due'
      | 'reference'
      | 'payment'
      | 'sender'
      | 'senderDetails'
      | 'recipient'
      | 'recipientDetails'
      | 'quantityLabel'
      | 'taxLabel'
      | 'taxRate'
      | 'discount'
      | 'shipping'
      | 'notes'
      | 'terms'
      | 'accent',
    label: string,
    type: 'text' | 'textarea' | 'number' | 'date' | 'color' = 'text',
    maxLength = 4000,
  ) => (
    <Field
      key={key}
      label={label}
      type={type}
      maxLength={maxLength}
      value={draft[key]}
      onChange={(value) => change(key, value)}
    />
  );
  return (
    <section className="document-designer" aria-label={`${labels.title} designer`}>
      <div className="document-toolbar">
        <div>
          <strong>Document designer</strong>
          <span>
            {draft.items.length} {draft.items.length === 1 ? 'item' : 'items'} · on this device
          </span>
        </div>
        <div className="tool-actions">
          <Button
            variant="quiet"
            disabled={!ready || busy}
            onClick={() => {
              if (
                !window.confirm(
                  'Start a new document? Save the current project first if you want to keep it.',
                )
              )
                return;
              clearOutput();
              setDraft(emptyBusinessDocument(kind, draft.date));
              setStatus('New draft. Nothing was saved or uploaded.');
            }}
          >
            New document
          </Button>
          <Button
            variant="quiet"
            disabled={!ready || busy}
            onClick={() => importInput.current?.click()}
          >
            Open project
          </Button>
          <Button variant="quiet" disabled={!ready || busy} onClick={saveProject}>
            Save project
          </Button>
          <Button
            variant="quiet"
            disabled={!ready || busy}
            onClick={() => {
              try {
                validateBusinessDocumentForExport(draft);
                window.print();
              } catch (caught) {
                setError(
                  caught instanceof Error
                    ? caught.message
                    : 'Complete the document before printing.',
                );
              }
            }}
          >
            Print layout
          </Button>
          <Button disabled={!ready || busy} onClick={() => void create()}>
            Generate PDF
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => pending.current?.abort()}>
              Cancel
            </Button>
          ) : null}
        </div>
        <input
          ref={importInput}
          className="visually-hidden"
          type="file"
          accept="application/json,.json"
          aria-label="Open document project"
          disabled={!ready || busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            void openProject(file);
          }}
        />
      </div>
      <div className="document-workspace">
        <div className="document-inspector">
          <HoverRows changes={tab}>
            <div className="document-tabs" aria-label="Document controls">
              {(['document', 'design'] as const).map((value) => (
                <Button
                  key={value}
                  variant="quiet"
                  data-hover-row
                  data-row-selected={tab === value}
                  aria-pressed={tab === value}
                  onClick={() => setTab(value)}
                >
                  {value === 'document' ? 'Details & items' : 'Design'}
                </Button>
              ))}
            </div>
          </HoverRows>
          <fieldset disabled={!ready || busy} className="document-controls">
            <legend className="visually-hidden">Edit {labels.title.toLowerCase()}</legend>
            {tab === 'document' ? (
              <>
                <details open>
                  <summary>Document details</summary>
                  <div className="document-fields">
                    {plain('number', `${labels.title} number`, 'text', 64)}
                    {plain(
                      'date',
                      kind === 'timesheet-generator' ? 'Period start' : 'Document date',
                      'date',
                      10,
                    )}
                    {labels.due ? plain('due', labels.due, 'date', 10) : null}
                    {plain('reference', 'Reference (optional)', 'text', 200)}
                    {kind === 'receipt-generator' || kind === 'delivery-note'
                      ? plain(
                          'payment',
                          kind === 'delivery-note' ? 'Received by (optional)' : 'Payment method',
                          'text',
                          200,
                        )
                      : null}
                    {!packed ? (
                      <div className="document-field">
                        <label htmlFor={`${fieldId}-currency`}> Currency </label>
                        <select
                          id={`${fieldId}-currency`}
                          value={draft.currency}
                          onChange={(event) => change('currency', event.target.value)}
                        >
                          {businessCurrencies.map((currency) => (
                            <option key={currency}>{currency}</option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </div>
                </details>
                <details open>
                  <summary>People & addresses</summary>
                  <div className="document-fields">
                    {plain('sender', `${labels.from} name`, 'text', 200)}
                    {plain('senderDetails', `${labels.from} address & contact`, 'textarea')}
                    {plain('recipient', `${labels.to} name`, 'text', 200)}
                    {plain('recipientDetails', `${labels.to} address & contact`, 'textarea')}
                  </div>
                </details>
                <details open>
                  <summary>Line items</summary>
                  <div className="document-fields">
                    {plain('quantityLabel', 'Quantity column label', 'text', 32)}
                    {draft.items.map((item, index) => (
                      <fieldset className="document-item" key={index}>
                        <legend>Item {index + 1}</legend>
                        {dated ? (
                          <Field
                            label={`Item ${index + 1} date`}
                            type="date"
                            value={item.date}
                            onChange={(value) => updateItem(index, 'date', value)}
                          />
                        ) : null}
                        <Field
                          label={`Item ${index + 1} description`}
                          type="textarea"
                          maxLength={2000}
                          value={item.description}
                          onChange={(value) => updateItem(index, 'description', value)}
                        />
                        <div className="document-item-numbers">
                          <Field
                            label={`Item ${index + 1} quantity`}
                            type="number"
                            value={item.quantity}
                            onChange={(value) => updateItem(index, 'quantity', value)}
                          />
                          {!packed ? (
                            <Field
                              label={`Item ${index + 1} unit price`}
                              type="number"
                              value={item.price}
                              onChange={(value) => updateItem(index, 'price', value)}
                            />
                          ) : null}
                        </div>
                        <div className="document-item-actions">
                          <OrderMoves
                            upLabel={`Move item ${index + 1} up`}
                            downLabel={`Move item ${index + 1} down`}
                            upDisabled={index === 0}
                            downDisabled={index === draft.items.length - 1}
                            onUp={() => moveItem(index, -1)}
                            onDown={() => moveItem(index, 1)}
                          />
                          <Button
                            variant="quiet"
                            disabled={draft.items.length >= 200}
                            onClick={() =>
                              change('items', [
                                ...draft.items.slice(0, index + 1),
                                { ...item },
                                ...draft.items.slice(index + 1),
                              ])
                            }
                          >
                            Duplicate
                          </Button>
                          <Button
                            variant="danger"
                            disabled={draft.items.length === 1}
                            onClick={() =>
                              change(
                                'items',
                                draft.items.filter((_, row) => row !== index),
                              )
                            }
                          >
                            Remove item {index + 1}
                          </Button>
                        </div>
                      </fieldset>
                    ))}
                    <Button
                      variant="quiet"
                      disabled={draft.items.length >= 200}
                      onClick={() =>
                        change('items', [
                          ...draft.items,
                          { description: '', quantity: '1', price: '', date: draft.date },
                        ])
                      }
                    >
                      Add line item
                    </Button>
                  </div>
                </details>
                {!packed ? (
                  <details open>
                    <summary>Tax, discount & shipping</summary>
                    <div className="document-fields">
                      {plain('taxLabel', 'Tax label', 'text', 64)}
                      {plain('taxRate', 'Tax rate (%)', 'number', 32)}
                      <div className="document-field">
                        <label htmlFor={`${fieldId}-discount`}> Discount type </label>
                        <select
                          id={`${fieldId}-discount`}
                          value={draft.discountMode}
                          onChange={(event) =>
                            change(
                              'discountMode',
                              event.target.value as BusinessDocument['discountMode'],
                            )
                          }
                        >
                          <option value="percent">Percentage</option>
                          <option value="amount">Fixed amount</option>
                        </select>
                      </div>
                      {plain(
                        'discount',
                        draft.discountMode === 'percent' ? 'Discount (%)' : 'Discount amount',
                        'number',
                        32,
                      )}
                      {plain('shipping', 'Shipping (not taxed)', 'number', 32)}
                      <p className="document-help">
                        Discount applies before tax. Tax excludes shipping. Each line rounds before
                        totals. No currency exchange.
                      </p>
                    </div>
                  </details>
                ) : null}
                <details>
                  <summary>Notes & terms</summary>
                  <div className="document-fields">
                    {plain('notes', 'Notes', 'textarea', 8000)}
                    {plain(
                      'terms',
                      packed ? 'Terms / acknowledgment' : 'Terms / payment details',
                      'textarea',
                      8000,
                    )}
                  </div>
                </details>
              </>
            ) : (
              <div className="document-fields">
                <h3>Make it yours</h3>
                <div className="document-field">
                  <label htmlFor={`${fieldId}-template`}> Template </label>
                  <select
                    id={`${fieldId}-template`}
                    value={draft.template}
                    onChange={(event) =>
                      change('template', event.target.value as BusinessDocument['template'])
                    }
                  >
                    <option value="classic">Classic · accent stripe</option>
                    <option value="minimal">Minimal · clean lines</option>
                    <option value="editorial">Editorial · bold heading</option>
                  </select>
                </div>
                <div className="document-field">
                  <label htmlFor={`${fieldId}-paper`}> Paper size </label>
                  <select
                    id={`${fieldId}-paper`}
                    value={draft.paper}
                    onChange={(event) =>
                      change('paper', event.target.value as BusinessDocument['paper'])
                    }
                  >
                    <option value="a4">A4</option>
                    <option value="letter">US Letter</option>
                  </select>
                </div>
                {plain('accent', 'Accent color', 'color', 7)}
                <div className="document-field">
                  <label htmlFor={`${fieldId}-font`}> Document font </label>
                  <select
                    id={`${fieldId}-font`}
                    value={draft.font}
                    onChange={(event) =>
                      change('font', event.target.value as BusinessDocument['font'])
                    }
                  >
                    <option value="sans">Sans serif · Helvetica</option>
                    <option value="serif">Serif · Times</option>
                  </select>
                </div>
                <p className="document-help">
                  PDF fonts support Western European text. Unsupported characters produce an error;
                  text is never silently removed.
                </p>
              </div>
            )}
          </fieldset>
        </div>
        <div className="document-canvas">
          <div className="document-preview-toolbar">
            <div className="tool-actions">
              <Button
                variant="quiet"
                aria-pressed={view === 'layout'}
                onClick={() => setView('layout')}
              >
                Live layout
              </Button>
              <Button
                variant="quiet"
                aria-pressed={view === 'pdf'}
                disabled={!preview || !supportsPdfPreview}
                onClick={() => setView('pdf')}
              >
                PDF pages
              </Button>
            </div>
            <span>
              {draft.paper === 'a4' ? 'A4' : 'US Letter'}
              {!packed ? ` · ${draft.currency}` : ''}
            </span>
          </div>
          {view === 'pdf' && preview ? (
            <AdjustPreview
              file={preview.file}
              pageCount={preview.pages}
              previewEdge={1080}
              note="Actual exported PDF. Your draft stays editable."
            />
          ) : null}
          <article
            data-view-hidden={view === 'pdf' && Boolean(preview)}
            data-document-kind={kind}
            data-quantity-only={packed}
            className={`document-paper document-paper-${draft.template}`}
            style={
              {
                '--document-accent': draft.accent,
                fontFamily: draft.font === 'serif' ? 'Georgia, serif' : 'Arial, sans-serif',
              } as CSSProperties
            }
            aria-label="Live document layout"
          >
            <header>
              <div>
                <p>{draft.number || 'Document number'}</p>
                <h2>{labels.title}</h2>
              </div>
              <div>
                <p>{draft.date || 'Document date'}</p>
                {draft.due && labels.due ? (
                  <p>
                    {labels.due}: {draft.due}
                  </p>
                ) : null}
              </div>
            </header>
            {draft.reference ? <p>Reference: {draft.reference}</p> : null}
            {draft.payment ? (
              <p>
                {kind === 'delivery-note' ? 'Received by' : 'Payment method'}: {draft.payment}
              </p>
            ) : null}
            {kind === 'proforma-invoice' ? <p>Preliminary estimate — not a tax invoice.</p> : null}
            {kind === 'credit-note' ? <p>Positive amounts show the credit issued.</p> : null}
            <div className="document-parties">
              {[
                [labels.from, draft.sender, draft.senderDetails],
                [labels.to, draft.recipient, draft.recipientDetails],
              ].map(([label, name, details]) => (
                <section key={label}>
                  <h3>{label}</h3>
                  <strong>{name || 'Name'}</strong>
                  <p>{details || 'Address & contact'}</p>
                </section>
              ))}
            </div>
            <div className="document-table-wrap">
              <table>
                <thead>
                  <tr>
                    {dated ? <th scope="col">Date</th> : null}
                    <th scope="col" className="document-description">
                      Description
                    </th>
                    <th scope="col">{draft.quantityLabel || 'Qty'}</th>
                    {!packed ? (
                      <>
                        <th scope="col">Unit price</th>
                        <th scope="col">Amount</th>
                      </>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {draft.items.map((item, index) => (
                    <tr key={index}>
                      {dated ? <td>{item.date}</td> : null}
                      <td className="document-description">
                        {item.description || 'Item description'}
                      </td>
                      <td>{item.quantity}</td>
                      {!packed ? (
                        <>
                          <td>{item.price || '—'}</td>
                          <td>{totals?.lines[index]?.total ?? '—'}</td>
                        </>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!packed ? (
              <dl className="document-totals">
                {[
                  ['Subtotal', totals?.subtotal],
                  ['Discount', totals ? `−${totals.discount}` : undefined],
                  [`${draft.taxLabel || 'Tax'} (${draft.taxRate || '0'}%)`, totals?.tax],
                  ['Shipping', totals?.shipping],
                  [
                    kind === 'credit-note' ? 'Credit total' : 'Total',
                    totals ? `${draft.currency} ${totals.total}` : undefined,
                  ],
                ].map(([label, amount], index) => (
                  <div key={index}>
                    <dt>{label}</dt>
                    <dd>{amount ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>
                {kind === 'timesheet-generator' ? 'Total hours' : 'Total quantity'}:{' '}
                {totals?.quantityTotal ?? '—'}
              </p>
            )}
            {draft.notes ? (
              <section className="document-paper-notes">
                <h3>Notes</h3>
                <p>{draft.notes}</p>
              </section>
            ) : null}
            {draft.terms ? (
              <section className="document-paper-notes">
                <h3>{packed ? 'Terms / acknowledgment' : 'Terms / payment details'}</h3>
                <p>{draft.terms}</p>
              </section>
            ) : null}
            <p className="document-paper-caption">
              Layout preview. Generate PDF to review the actual pages and page breaks.
            </p>
          </article>
        </div>
      </div>
      <div className="document-status">
        <div>
          {status ? <p role="status">{status}</p> : null}
          {error ? <p role="alert">{error}</p> : null}
        </div>
        {preview ? (
          <a className="download-button" href={preview.url} download={`kitolune-${kind}.pdf`}>
            Download PDF
          </a>
        ) : null}
      </div>
      <details className="merge-notes">
        <summary>Limits & privacy</summary>
        <ul>
          <li>
            Drafts are ephemeral. Only Save project downloads an editable copy; no document autosave
            or upload.
          </li>
          <li>
            Up to 200 line items and 100 PDF pages. A4/Letter, 16 currencies; yen has no fractional
            units. No GST compliance or tax-filing guarantee.
          </li>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
