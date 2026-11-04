'use client';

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
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('Choose one PDF.');

  async function open(files: File[]) {
    const selected = files[0];
    if (!selected) return;
    setFile(selected);
    setError(null);
    setStatus('Reading on this device.');
    try {
      const report = await runner.report(kind, selected, new AbortController().signal);
      setText(report);
      setDownloadUrl((current) => {
        if (current) URL.revokeObjectURL(current);
        return URL.createObjectURL(new Blob([report], { type: 'text/plain' }));
      });
      setStatus('Ready. Nothing downloads automatically.');
    } catch (caught) {
      setText('');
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
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState('Choose two PDFs.');
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <h2>Two PDFs</h2>
      <FileDropzone
        label="Choose two PDFs"
        description="They stay on this device."
        accept="application/pdf,.pdf"
        multiple
        onFiles={(next) => {
          setFiles(next.slice(0, 2));
          setUrl(null);
          setStatus(next.length >= 2 ? 'Ready to alternate the pages.' : 'Choose two PDFs.');
        }}
      />
      <ol className="page-order" aria-label="Mix order">
        {files.map((file, index) => (
          <li key={`${file.name}-${index}`}>
            File {index + 1}: {file.name}
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted">
        Page 1 of the first file, then page 1 of the second, and so on.
      </p>
      <Button
        disabled={files.length !== 2}
        onClick={() => {
          void (async () => {
            setError(null);
            setStatus('Mixing on this device.');
            try {
              const output = await runner.save(
                'mix',
                files,
                { order: 'alternate' },
                {
                  signal: new AbortController().signal,
                  onProgress() {},
                },
              );
              setUrl(output.url);
              setStatus(`Ready: ${output.pageCount} pages. Nothing downloads automatically.`);
            } catch (caught) {
              setError(
                caught instanceof JobError ? caught.safeMessage : 'The PDFs could not be mixed.',
              );
            }
          })();
        }}
      >
        Alternate pages
      </Button>
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <a className="download-button" href={url} download="kitolune-mixed.pdf">
          Download mixed PDF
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

export function SignTool({ limitations }: { limitations: string[] }) {
  const [pageCount, setPageCount] = useState(0);
  const [text, setText] = useState('Signed');
  const trimmed = text.trim();
  const problem =
    pageCount && (trimmed.length < 1 || trimmed.length > 40) ? 'Use 1 to 40 characters.' : null;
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
      run={(file, runner, handlers) => runner.save('sign', [file], { text: trimmed }, handlers)}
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
      {pageCount ? (
        <AdjustPreview
          pageCount={pageCount}
          note="The words sit at the bottom. This does not cryptographically sign the file."
          marksFor={() => [
            { text: trimmed || 'Signed', anchor: 'bottom', size: 14, inset: 28, color: '#1f294d' },
          ]}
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
  const [file, setFile] = useState<File | null>(null);
  const [maxKiB, setMaxKiB] = useState<128 | 512 | 2048>(512);
  const [status, setStatus] = useState('Choose one PDF.');
  const [url, setUrl] = useState<string | null>(null);
  const [name, setName] = useState('kitolune-parts.zip');
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="tool-panel">
      <FileDropzone
        label="Choose a PDF"
        description="Up to 200 pages."
        accept="application/pdf,.pdf"
        onFiles={(files) => {
          setFile(files[0] ?? null);
          setUrl(null);
        }}
      />
      <fieldset className="tool-options">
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
      ) : null}
      <Button
        disabled={!file}
        onClick={() => {
          if (!file) return;
          void (async () => {
            setError(null);
            setStatus('Splitting on this device.');
            try {
              const output = await runner.sized(
                file,
                { maxKiB },
                { signal: new AbortController().signal, onProgress() {} },
              );
              setUrl(output.url);
              setName(output.suggestedName);
              setStatus(
                `Ready: ${output.outputCount} part${output.outputCount === 1 ? '' : 's'}. Nothing downloads automatically.`,
              );
            } catch (caught) {
              setError(
                caught instanceof JobError ? caught.safeMessage : 'The PDF could not be split.',
              );
            }
          })();
        }}
      >
        Split by size
      </Button>
      <p role="status">{status}</p>
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
      {url ? (
        <a className="download-button" href={url} download={name}>
          Download parts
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
      {file ? (
        <AdjustPreview
          file={file}
          pageCount={1}
          note="Counts come from the text layer, not from a scan."
        />
      ) : null}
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
        <a className="download-button" href={url} download="kitolune-trimmed.pdf">
          Download PDF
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
