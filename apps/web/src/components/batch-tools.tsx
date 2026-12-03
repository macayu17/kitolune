'use client';
import { ResultPreview } from '@/components/page-strip';

import { FileDropzone } from '@/components/local-file-drop';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import {
  createMergeRunner,
  JobError,
  type MergeRunner,
  type ReportKind,
} from '@kitolune/processing-core';
import { extractPageText } from '@/lib/page-preview';
import { renderPageFrame } from '@/lib/page-preview';
import { createMergeWorker } from '@/lib/merge-worker';
import { AdjustPreview } from './adjust-preview';
import { OptionBreak } from './page-scope';
import { PdfSession } from './pdf-session';

function useRunner(): MergeRunner {
  const runner = useRef<MergeRunner | null>(null);
  if (!runner.current) runner.current = createMergeRunner(createMergeWorker);
  useEffect(() => () => runner.current?.dispose(), []);
  return runner.current;
}

export function ReportTool({
  kind,
  action,
  limitations,
}: {
  kind: ReportKind;
  action: string;
  limitations: string[];
}) {
  const runner = useRunner();
  const request = useRef<AbortController | null>(null);
  const reportUrl = useRef<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('Choose one PDF.');
  useEffect(
    () => () => {
      request.current?.abort();
      if (reportUrl.current) URL.revokeObjectURL(reportUrl.current);
    },
    [],
  );

  async function open(files: File[]) {
    const selected = files[0];
    if (!selected) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    if (reportUrl.current) URL.revokeObjectURL(reportUrl.current);
    reportUrl.current = null;
    setDownloadUrl(null);
    setText('');
    setFile(selected);
    setError(null);
    setStatus('Reading on this device.');
    try {
      const report = await runner.report(kind, selected, controller.signal);
      if (controller.signal.aborted) return;
      setText(report);
      reportUrl.current = URL.createObjectURL(new Blob([report], { type: 'text/plain' }));
      setDownloadUrl(reportUrl.current);
      setStatus('Ready. Nothing downloads automatically.');
    } catch (caught) {
      if (controller.signal.aborted) return;
      setError(caught instanceof JobError ? caught.safeMessage : 'This PDF could not be read.');
      setStatus('Choose another PDF.');
    }
  }

  return (
    <section className="tool-panel">
      <h2>Your PDF</h2>
      <FileDropzone
        label="Choose a PDF"
        description="It stays on this device."
        accept="application/pdf,.pdf"
        onFiles={(files) => void open(files)}
      />
      {file ? <AdjustPreview file={file} pageCount={1} note={status} /> : null}
      {text ? (
        <pre className="text-preview" tabIndex={0}>
          {text}
        </pre>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : (
        <p role="status">{status}</p>
      )}
      {text && downloadUrl ? (
        <a className="download-button mt-4" href={downloadUrl} download="kitolune-report.txt">
          {action}
        </a>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function MarginTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [margin, setMargin] = useState<18 | 36 | 72>(36);
  return (
    <PdfSession
      limitations={limitations}
      action="Add margin"
      cancelName="margin"
      downloadLabel="Download margined PDF"
      confirmTitle="Remove the margined PDF?"
      confirmBody="Your original PDF is unchanged."
      ready={pageCount > 0}
      onFile={setPageCount}
      run={(file, runner, handlers) => runner.save('margin', [file], { margin }, handlers)}
    >
      <fieldset className="tool-options">
        <legend className="visually-hidden">Margin</legend>
        {(
          [
            [18, 'Quarter inch'],
            [36, 'Half inch'],
            [72, 'One inch'],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input
              type="radio"
              name="added-margin"
              checked={margin === value}
              onChange={() => setMargin(value)}
            />{' '}
            {label}
          </label>
        ))}
      </fieldset>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          pad={margin}
          note="The page sits inside the new margin."
        />
      ) : null}
    </PdfSession>
  );
}

export function BookletTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  return (
    <PdfSession
      limitations={limitations}
      action="Make booklet"
      cancelName="booklet"
      downloadLabel="Download booklet PDF"
      confirmTitle="Remove the booklet?"
      confirmBody="Your original PDF is unchanged."
      ready={pageCount > 0}
      onFile={setPageCount}
      run={(file, runner, handlers) => runner.save('booklet', [file], { pages: 'all' }, handlers)}
    >
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          note={`${pageCount} pages become ${Math.ceil(pageCount / 4)} landscape sheets, last page beside the first.`}
        />
      ) : null}
    </PdfSession>
  );
}

export function MixTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const abort = useRef<AbortController | null>(null);
  const release = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState('Choose two PDFs.');
  const [url, setUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState('kitolune-mixed.pdf');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abort.current?.abort();
      release.current?.();
    };
  }, []);

  function forgetResult() {
    release.current?.();
    release.current = null;
    setUrl(null);
  }

  async function mix() {
    if (abort.current || files.length !== 2) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    forgetResult();
    setStatus('Mixing on this device.');
    try {
      const output = await runner.save(
        'mix',
        files,
        { order: 'alternate' },
        { signal: controller.signal, onProgress() {} },
      );
      if (!alive.current || controller.signal.aborted) {
        output.revoke();
        return;
      }
      release.current = output.revoke;
      setUrl(output.url);
      setDownloadName(output.suggestedName);
      setStatus(
        `Ready: ${output.pageCount} ${output.pageCount === 1 ? 'page' : 'pages'}. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (!alive.current) return;
      if (controller.signal.aborted) {
        setStatus('Mixing cancelled. Your files are unchanged.');
        return;
      }
      setError(caught instanceof JobError ? caught.safeMessage : 'The PDFs could not be mixed.');
      setStatus('Check the files and try again.');
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <div className="tool-work">
      <section className="tool-panel">
        <h2>Your PDFs</h2>
        <FileDropzone
          label="Choose two PDFs"
          description="They stay on this device."
          accept="application/pdf,.pdf"
          multiple
          disabled={busy}
          onFiles={(next) => {
            const chosen = next.slice(0, 2);
            setFiles(chosen);
            forgetResult();
            setError(null);
            setStatus(chosen.length >= 2 ? 'Ready to alternate the pages.' : 'Choose two PDFs.');
          }}
        />
        {files.map((file, index) => (
          <p className="tool-file-info" key={`${file.name}-${file.size}-${index}`}>
            <span className="file-name">{file.name}</span>
            <span className="file-meta">
              File {index + 1} · {(file.size / 1024).toFixed(1)} KiB
            </span>
          </p>
        ))}
        <p className="local-note">Both files stay on this device. Nothing is uploaded.</p>
      </section>
      <section className="tool-panel">
        <h2>Options</h2>
        <p className="text-sm text-muted">
          Page 1 of the first file, then page 1 of the second, and so on. The shorter file stops
          when its pages run out.
        </p>
      </section>
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">{status}</p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          {url ? (
            <>
              <ResultPreview url={url} name={downloadName} />
              <a className="download-button" href={url} download={downloadName}>
                Download mixed PDF
              </a>
            </>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={busy || files.length !== 2} onClick={() => void mix()}>
            Alternate pages
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => abort.current?.abort()}>
              Cancel mix
            </Button>
          ) : null}
        </div>
      </div>
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function SignTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('Signed');
  const [where, setWhere] = useState<'last' | 'all'>('last');
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('right');
  const [size, setSize] = useState<14 | 18 | 24>(18);
  const [style, setStyle] = useState<'script' | 'plain'>('script');
  const trimmed = text.trim();
  const problem =
    pageCount && (trimmed.length < 1 || trimmed.length > 40) ? 'Use 1 to 40 characters.' : null;
  const choice = <T extends string | number>(
    name: string,
    value: T,
    current: T,
    set: (value: T) => void,
    label: string,
  ) => (
    <label key={`${name}-${value}`}>
      <input type="radio" name={name} checked={current === value} onChange={() => set(value)} />{' '}
      {label}
    </label>
  );
  return (
    <PdfSession
      limitations={limitations}
      action="Add signature"
      cancelName="signature"
      downloadLabel="Download signed PDF"
      confirmTitle="Remove the signed PDF?"
      confirmBody="Your original PDF is unchanged. This is not a digital signature."
      ready={Boolean(pageCount) && !problem}
      onFile={setPageCount}
      run={(file, runner, handlers) =>
        runner.save('sign', [file], { text: trimmed, where, align, size, style }, handlers)
      }
    >
      <label className="tool-option-field">
        Signature text
        <input value={text} maxLength={40} onChange={(event) => setText(event.target.value)} />
      </label>
      {problem ? (
        <p role="alert" className="text-danger">
          {problem}
        </p>
      ) : null}
      <fieldset className="tool-options">
        <legend className="visually-hidden">Signature placement and style</legend>
        {choice('sign-where', 'last', where, setWhere, 'Last page')}
        {choice('sign-where', 'all', where, setWhere, 'Every page')}
        <OptionBreak />
        {choice('sign-align', 'left', align, setAlign, 'Left')}
        {choice('sign-align', 'center', align, setAlign, 'Center')}
        {choice('sign-align', 'right', align, setAlign, 'Right')}
        <OptionBreak />
        {choice('sign-size', 14, size, setSize, 'Small')}
        {choice('sign-size', 18, size, setSize, 'Medium')}
        {choice('sign-size', 24, size, setSize, 'Large')}
        <OptionBreak />
        {choice('sign-style', 'script', style, setStyle, 'Italic')}
        {choice('sign-style', 'plain', style, setStyle, 'Plain')}
      </fieldset>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          note="The signature is drawn on the page with a line under it. This does not cryptographically sign the file."
          marksFor={(page) =>
            where === 'last' && page !== pageCount - 1
              ? []
              : [
                  {
                    text: trimmed || 'Signed',
                    anchor:
                      align === 'left'
                        ? 'bottom-left'
                        : align === 'center'
                          ? 'bottom'
                          : 'bottom-right',
                    size,
                    inset: 48,
                    color: '#1f294d',
                    ...(style === 'script'
                      ? {
                          fontFamily: '"Times New Roman", Times, serif',
                          fontStyle: 'italic' as const,
                        }
                      : {}),
                  },
                ]
          }
        />
      ) : null}
    </PdfSession>
  );
}

export function FlattenTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  return (
    <PdfSession
      limitations={limitations}
      action="Flatten form"
      cancelName="flatten"
      downloadLabel="Download flat PDF"
      confirmTitle="Remove the flat PDF?"
      confirmBody="Your original PDF is unchanged."
      ready={pageCount > 0}
      onFile={setPageCount}
      run={(file, runner, handlers) => runner.save('flatten', [file], { pages: 'all' }, handlers)}
    >
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          note="Form values are drawn into the page. A file with no fields is refused."
        />
      ) : null}
    </PdfSession>
  );
}

export function InsertTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [where, setWhere] = useState<'start' | 'end'>('end');
  const [count, setCount] = useState<1 | 2 | 3>(1);
  return (
    <PdfSession
      limitations={limitations}
      action="Insert blank pages"
      cancelName="insert"
      downloadLabel="Download PDF"
      confirmTitle="Remove the new PDF?"
      confirmBody="Your original PDF is unchanged."
      ready={pageCount > 0}
      onFile={setPageCount}
      run={(file, runner, handlers) => runner.save('insert', [file], { where, count }, handlers)}
    >
      <fieldset className="tool-options">
        <legend className="visually-hidden">Blank pages</legend>
        <label>
          <input
            type="radio"
            name="blank-where"
            checked={where === 'start'}
            onChange={() => setWhere('start')}
          />{' '}
          Start
        </label>
        <label>
          <input
            type="radio"
            name="blank-where"
            checked={where === 'end'}
            onChange={() => setWhere('end')}
          />{' '}
          End
        </label>
        <OptionBreak />
        {([1, 2, 3] as const).map((value) => (
          <label key={value}>
            <input
              type="radio"
              name="blank-count"
              checked={count === value}
              onChange={() => setCount(value)}
            />{' '}
            {value}
          </label>
        ))}
      </fieldset>
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          note={`${count} blank page${count === 1 ? '' : 's'} at the ${where}.`}
        />
      ) : null}
    </PdfSession>
  );
}

export function SizeSplitTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const abort = useRef<AbortController | null>(null);
  const release = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  const [file, setFile] = useState<File | null>(null);
  const [maxKiB, setMaxKiB] = useState<128 | 512 | 2048>(512);
  const [status, setStatus] = useState('Choose one PDF.');
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState('kitolune-parts.zip');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      abort.current?.abort();
      release.current?.();
    };
  }, []);

  function forgetResult() {
    release.current?.();
    release.current = null;
    setUrl(null);
  }

  async function split() {
    if (abort.current || !file) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    forgetResult();
    setStatus('Splitting on this device.');
    try {
      const output = await runner.sized(
        file,
        { maxKiB },
        { signal: controller.signal, onProgress() {} },
      );
      if (!alive.current || controller.signal.aborted) {
        output.revoke();
        return;
      }
      release.current = output.revoke;
      setUrl(output.url);
      setName(output.suggestedName);
      setStatus(
        `Ready: ${output.outputCount} ${output.outputCount === 1 ? 'part' : 'parts'}. Nothing downloads automatically.`,
      );
    } catch (caught) {
      if (!alive.current) return;
      if (controller.signal.aborted) {
        setStatus('Split cancelled. Your file is unchanged.');
        return;
      }
      setError(caught instanceof JobError ? caught.safeMessage : 'The PDF could not be split.');
      setStatus('Check the file and try again.');
    } finally {
      if (abort.current === controller) abort.current = null;
      if (alive.current) setBusy(false);
    }
  }

  return (
    <div className="tool-work">
      <section className="tool-panel">
        <h2>Your PDF</h2>
        <FileDropzone
          label="Choose a PDF"
          description="Up to 200 pages."
          accept="application/pdf,.pdf"
          disabled={busy}
          onFiles={(files) => {
            setFile(files[0] ?? null);
            forgetResult();
            setError(null);
            setStatus(files[0] ? 'Ready to split by size.' : 'Choose one PDF.');
          }}
        />
        {file ? (
          <p className="tool-file-info">
            <span className="file-name">{file.name}</span>
            <span className="file-meta">{(file.size / 1024).toFixed(1)} KiB</span>
          </p>
        ) : null}
        <p className="local-note">Your original stays on this device and is never overwritten.</p>
      </section>
      <section className="tool-panel">
        <h2>Options</h2>
        <fieldset className="tool-options" disabled={busy || !file}>
          <legend className="visually-hidden">Part size</legend>
          {([128, 512, 2048] as const).map((value) => (
            <label key={value}>
              <input
                type="radio"
                name="part-size"
                checked={maxKiB === value}
                onChange={() => setMaxKiB(value)}
              />{' '}
              {value} KiB
            </label>
          ))}
        </fieldset>
        {file ? (
          <AdjustPreview
            file={file}
            pageCount={1}
            note={`Parts stay under ${maxKiB} KiB. A larger single page stays whole.`}
          />
        ) : (
          <p className="text-sm text-muted">
            The PDF is divided into parts that stay under the size you choose.
          </p>
        )}
      </section>
      <div className="tool-action-bar">
        <div className="tool-action-copy">
          <p role="status">{status}</p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
          {url ? (
            <>
              <ResultPreview url={url} name={name} />
              <a className="download-button" href={url} download={name}>
                Download parts
              </a>
            </>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={busy || !file} onClick={() => void split()}>
            Split by size
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => abort.current?.abort()}>
              Cancel split
            </Button>
          ) : null}
        </div>
      </div>
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}

export function WordCountTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [rows, setRows] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  async function open(files: File[]) {
    const selected = files[0];
    if (!selected) return;
    setFile(selected);
    setError(null);
    const controller = new AbortController();
    const [inspected] = await runner.inspect([selected], controller.signal);
    if (!inspected?.ok) {
      setError(inspected?.safeMessage ?? 'This PDF could not be read.');
      setRows([]);
      return;
    }
    const pages = Array.from({ length: Math.min(40, inspected.pageCount) }, (_, index) => index);
    const lines = await extractPageText(selected, pages, controller.signal);
    if (!lines) {
      setError('This browser could not read the text layer.');
      setRows([]);
      return;
    }
    const counts = lines.map((line) => line.trim().split(/\s+/).filter(Boolean).length);
    const total = counts.reduce((sum, count) => sum + count, 0);
    setRows([`Words: ${total}`, ...counts.map((count, index) => `Page ${index + 1}: ${count}`)]);
  }
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="The first 40 pages are counted."
        accept="application/pdf,.pdf"
        onFiles={(files) => void open(files)}
      />
      {rows.length ? (
        <pre className="text-preview" tabIndex={0}>
          {rows.join('\n')}
        </pre>
      ) : null}
      {file ? (
        <AdjustPreview
          file={file}
          pageCount={1}
          note="Counts come from the text layer, not from a scan."
        />
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function CompareTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [files, setFiles] = useState<File[]>([]);
  const [rows, setRows] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose two PDFs"
        description="Text layers are compared on this device."
        accept="application/pdf,.pdf"
        multiple
        onFiles={(next) => setFiles(next.slice(0, 2))}
      />
      <ol className="page-order">
        {files.map((file) => (
          <li key={file.name}>{file.name}</li>
        ))}
      </ol>
      <Button
        disabled={files.length !== 2}
        onClick={() => {
          void (async () => {
            setError(null);
            const controller = new AbortController();
            const inspected = await runner.inspect(files, controller.signal);
            if (inspected.some((item) => !item.ok)) {
              setError('One of the PDFs could not be read.');
              return;
            }
            const pageCount = Math.min(
              20,
              ...inspected.map((item) => (item.ok ? item.pageCount : 0)),
            );
            const pages = Array.from({ length: pageCount }, (_, index) => index);
            const [left, right] = await Promise.all([
              extractPageText(files[0]!, pages, controller.signal),
              extractPageText(files[1]!, pages, controller.signal),
            ]);
            if (!left || !right) {
              setError('One of the PDFs could not be read.');
              return;
            }
            const length = Math.max(left.length, right.length);
            setRows(
              Array.from({ length }, (_, index) =>
                (left[index] ?? '').trim() === (right[index] ?? '').trim()
                  ? `Page ${index + 1}: same text`
                  : `Page ${index + 1}: different text`,
              ),
            );
          })();
        }}
      >
        Compare text
      </Button>
      {rows.length ? (
        <pre className="text-preview" tabIndex={0}>
          {rows.join('\n')}
        </pre>
      ) : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function GrayTool({ limitations }: { limitations: string[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState(1);
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="The preview is grayscale. The file is not changed."
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setPageCount(1);
        }}
      />
      {file ? (
        <AdjustPreview
          file={file}
          pageCount={pageCount}
          filter="grayscale(1)"
          note="Preview only. Nothing is exported or uploaded."
        />
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function BlankTool({ limitations }: { limitations: string[] }) {
  const runner = useRunner();
  const [file, setFile] = useState<File | null>(null);
  const [blank, setBlank] = useState<number[]>([]);
  const [status, setStatus] = useState('Choose one PDF. The first 30 pages are checked.');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function scan(selected: File) {
    setFile(selected);
    setUrl(null);
    setError(null);
    setStatus('Looking for blank pages on this device.');
    const controller = new AbortController();
    const [inspected] = await runner.inspect([selected], controller.signal);
    if (!inspected?.ok) {
      setError(inspected?.safeMessage ?? 'This PDF could not be read.');
      return;
    }
    const found: number[] = [];
    for (let index = 0; index < Math.min(30, inspected.pageCount); index += 1) {
      const frame = await renderPageFrame(selected, index, new AbortController().signal);
      if (!frame) break;
      const image = new Image();
      image.src = frame.url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 24;
      canvas.height = 24;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      context?.drawImage(image, 0, 0, 24, 24);
      const data = context?.getImageData(0, 0, 24, 24).data;
      URL.revokeObjectURL(frame.url);
      if (!data) continue;
      let ink = 0;
      for (let pixel = 0; pixel < data.length; pixel += 4) {
        if (data[pixel]! < 245 || data[pixel + 1]! < 245 || data[pixel + 2]! < 245) ink += 1;
      }
      if (ink < 6) found.push(index + 1);
    }
    setBlank(found);
    setStatus(
      found.length
        ? `Blank-looking pages: ${found.join(', ')}.`
        : 'No blank-looking pages in the first 30.',
    );
  }

  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="Blank-looking pages are listed before anything is removed."
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          const selected = files[0];
          if (selected) void scan(selected);
        }}
      />
      {file ? <AdjustPreview file={file} pageCount={1} note={status} /> : null}
      <Button
        disabled={!file || blank.length === 0}
        onClick={() => {
          if (!file) return;
          void (async () => {
            try {
              const output = await runner.save(
                'delete',
                [file],
                { pages: blank.join(',') },
                { signal: new AbortController().signal, onProgress() {} },
              );
              setUrl(output.url);
              setStatus(`Ready: ${output.pageCount} pages remain.`);
            } catch (caught) {
              setError(
                caught instanceof JobError ? caught.safeMessage : 'The pages could not be removed.',
              );
            }
          })();
        }}
      >
        Remove blank pages
      </Button>
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <>
          <ResultPreview url={url} name={'kitolune-trimmed.pdf'} />
          <a className="download-button" href={url} download="kitolune-trimmed.pdf">
            Download PDF
          </a>
        </>
      ) : null}
      <details className="merge-notes">
        <summary>Limits</summary>
        <ul>
          {limitations.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </details>
    </section>
  );
}
