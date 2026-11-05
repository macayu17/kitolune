'use client';

import { useEffect, useRef, useState } from 'react';
import { Button } from '@kitolune/ui';
import { createMergeRunner, JobError } from '@kitolune/processing-core';
import type { OfflinePack } from '@kitolune/offline-manager';
import { FileDropzone } from './local-file-drop';
import { runLocalEmbeddings } from '@/lib/local-embeddings';
import {
  semanticSimilarity,
  sourcePassages,
  type SourcePage,
  type SourcePassage,
} from '@/lib/semantic-matching';
import { installAssets, packCacheName, readOfflineManifest, verifyCache } from '@/lib/studio-pack';
import { createMergeWorker } from '@/lib/merge-worker';
import { extractPageText, releasePagePreviews } from '@/lib/page-preview';
import { isPdfBytes } from '@kitolune/pdf-engine/signature';

type SearchHit = SourcePassage & { score: number; sourceIndex: number };
const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MiB`;

export function SemanticTool({
  mode,
  limitations,
}: {
  mode: 'search' | 'similarity';
  limitations: string[];
}) {
  const [packs, setPacks] = useState<OfflinePack[]>([]);
  const [installed, setInstalled] = useState(false);
  const [checking, setChecking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Checking local AI tools.');
  const [error, setError] = useState('');
  const [source, setSource] = useState('');
  const [other, setOther] = useState('');
  const [pdfPages, setPdfPages] = useState<SourcePage[] | null>(null);
  const [sourceName, setSourceName] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const active = useRef<AbortController | null>(null);
  const alive = useRef(true);
  const clearResults = () => {
    setHits(null);
    setScore(null);
    setError('');
  };
  useEffect(() => {
    alive.current = true;
    void (async () => {
      try {
        const manifest = await readOfflineManifest();
        const ids = mode === 'search' ? ['local-ai', 'merge-pdf', 'pdf-studio'] : ['local-ai'];
        const selected = ids.map((id) => manifest.packs.find((pack) => pack.id === id));
        if (selected.some((pack) => !pack))
          throw new Error('The local AI pack is missing from this build.');
        const available = selected as OfflinePack[];
        const ready = (
          await Promise.all(available.map((pack) => verifyCache(packCacheName(pack), pack.assets)))
        ).every(Boolean);
        if (alive.current) {
          setPacks(available);
          setInstalled(ready);
          setStatus(
            ready
              ? 'Local AI tools are ready.'
              : 'Download the model once to use these tools on this device.',
          );
        }
      } catch (caught) {
        if (alive.current)
          setError(
            caught instanceof Error ? caught.message : 'The local AI pack could not be checked.',
          );
      } finally {
        if (alive.current) setChecking(false);
      }
    })();
    return () => {
      alive.current = false;
      active.current?.abort();
      releasePagePreviews();
    };
  }, [mode]);

  async function task(action: (controller: AbortController) => Promise<void>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    clearResults();
    try {
      await action(controller);
    } catch (caught) {
      if (alive.current) {
        if (controller.signal.aborted) setStatus('Cancelled. Your original inputs are unchanged.');
        else {
          if (caught instanceof JobError && caught.code === 'pack-missing') setInstalled(false);
          setError(
            caught instanceof JobError
              ? caught.safeMessage
              : caught instanceof Error
                ? caught.message
                : 'The local action could not finish.',
          );
          setStatus('Check the input and try again.');
        }
      }
    } finally {
      if (active.current === controller) active.current = null;
      if (alive.current) setBusy(false);
    }
  }
  async function prepare() {
    await task(async (controller) => {
      for (const pack of packs) {
        await installAssets(packCacheName(pack), pack.assets, controller.signal, (done, total) => {
          if (alive.current)
            setStatus(`Downloading ${pack.id}: ${megabytes(done)} of ${megabytes(total)}.`);
        });
        if (!(await verifyCache(packCacheName(pack), pack.assets)))
          throw new Error('The downloaded AI tools failed verification. Reinstall them.');
      }
      if (controller.signal.aborted) return;
      if (alive.current) {
        setInstalled(true);
        setStatus('Local AI tools are ready.');
      }
    });
  }
  async function removeModel() {
    await task(async () => {
      const model = packs.find((pack) => pack.id === 'local-ai');
      if (model) await caches.delete(packCacheName(model));
      if (alive.current) {
        setInstalled(false);
        setStatus('Local AI files removed. Your source inputs are unchanged.');
      }
    });
  }
  async function readSource(files: File[]) {
    setSource('');
    setPdfPages(null);
    setSourceName('');
    await task(async (controller) => {
      const file = files[0];
      if (files.length !== 1 || !file) throw new Error('Choose one source document.');
      if (!file.size || file.size > 8 * 1024 * 1024)
        throw new Error('Choose a nonempty document up to 8 MiB.');
      setStatus('Reading the document on this device.');
      const isPdf = isPdfBytes(new Uint8Array(await file.slice(0, 5).arrayBuffer()));
      if (isPdf) {
        if (typeof OffscreenCanvas === 'undefined')
          throw new Error(
            'PDF text reading is unavailable in this browser. You can paste text or open a UTF-8 text file.',
          );
        const runner = createMergeRunner(createMergeWorker);
        try {
          const [inspection] = await runner.inspect([file], controller.signal);
          if (!inspection?.ok)
            throw new JobError(
              inspection?.code ?? 'invalid-input',
              inspection?.safeMessage ?? 'This PDF could not be read.',
            );
          if (inspection.pageCount > 25)
            throw new Error('Use a PDF of up to 25 pages. Split a longer document first.');
          const indexes = Array.from({ length: inspection.pageCount }, (_, index) => index);
          const text = await extractPageText(file, indexes, controller.signal);
          if (!text) throw new Error('This browser could not read the PDF text.');
          const pages = text.map((text, index) => ({ page: index + 1, text }));
          const chunks = sourcePassages(pages);
          if (controller.signal.aborted) return;
          if (alive.current) {
            setPdfPages(pages);
            setSourceName(file.name);
            setStatus(
              `${pages.length} PDF pages, ${chunks.length} passages ready. Scanned pages need OCR.`,
            );
          }
        } finally {
          runner.dispose();
          releasePagePreviews();
        }
      } else {
        if (!/\.(txt|md)$/i.test(file.name) || file.size > 256 * 1024)
          throw new Error('Choose a PDF, or a UTF-8 .txt/.md file up to 256 KiB.');
        let text: string;
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer());
        } catch {
          throw new Error('Save this text file as UTF-8 before opening it.');
        }
        if (text.includes('\0'))
          throw new Error('This file contains binary data. Choose a text document.');
        sourcePassages([{ text }]);
        if (controller.signal.aborted) return;
        if (alive.current) {
          setSource(text);
          setSourceName(file.name);
          setStatus('Source text is ready.');
        }
      }
    });
  }
  async function run() {
    await task(async (controller) => {
      setStatus('Running the local model. Your text stays on this device.');
      const options = {
        signal: controller.signal,
        onProgress: (done: number, total: number) => {
          if (alive.current) setStatus(`Embedded ${done} of ${total} passages locally.`);
        },
      };
      if (mode === 'similarity') {
        const vectors = await runLocalEmbeddings([source, other], options);
        if (!controller.signal.aborted && alive.current) {
          setScore(semanticSimilarity(vectors[0]!, vectors[1]!));
          setStatus('Comparison complete.');
        }
      } else {
        const passages = sourcePassages(pdfPages ?? [{ text: source }]);
        const vectors = await runLocalEmbeddings(
          [...passages.map((passage) => passage.text), other],
          options,
        );
        const query = vectors.at(-1)!;
        const results = passages
          .map((passage, index) => ({
            ...passage,
            sourceIndex: index + 1,
            score: semanticSimilarity(vectors[index]!, query),
          }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 5);
        if (!controller.signal.aborted && alive.current) {
          setHits(results);
          setStatus('Search complete. Results quote the original source.');
        }
      }
    });
  }
  const ready =
    installed && !busy && (pdfPages !== null || Boolean(source.trim())) && Boolean(other.trim());
  return (
    <div className="semantic-tool">
      <section className="semantic-setup tool-panel" aria-label="Local AI setup">
        <div>
          <strong>On-device sentence model</strong>
          <p>English semantic matching · all-MiniLM-L6-v2 · no account or document upload.</p>
          <p>
            {mode === 'search'
              ? 'Setup includes the local model and PDF text engine. '
              : 'Setup includes the local model. '}
            {packs.length
              ? `${megabytes(packs.reduce((sum, pack) => sum + pack.expectedBytes, 0))} of static application files.`
              : 'Checking download size…'}{' '}
            Embeddings stay in memory. Documents remain ephemeral unless you explicitly save a
            session.
          </p>
        </div>
        {!installed ? (
          <Button disabled={busy || checking || !packs.length} onClick={() => void prepare()}>
            Download local AI tools
          </Button>
        ) : (
          <>
            <span className="semantic-ready">Ready on this device</span>
            <Button variant="quiet" disabled={busy} onClick={() => void removeModel()}>
              Remove AI model
            </Button>
          </>
        )}
        <a href="/ai/THIRD_PARTY.txt">Model and runtime licenses</a>
      </section>
      <div className="semantic-inputs">
        <section className="tool-panel">
          <h2>{mode === 'similarity' ? 'First passage' : 'Source document'}</h2>
          {mode === 'search' ? (
            <FileDropzone
              label="Choose a document"
              description="PDF up to 25 pages / 8 MiB, or UTF-8 TXT/Markdown. No OCR."
              accept="application/pdf,text/plain,text/markdown,.pdf,.txt,.md"
              disabled={busy || !installed}
              onFiles={(files) => void readSource(files)}
            />
          ) : null}
          {sourceName ? <p className="file-name">{sourceName}</p> : null}
          {pdfPages ? (
            <>
              <p>{pdfPages.length} pages read locally.</p>
              <Button
                variant="quiet"
                disabled={busy}
                onClick={() => {
                  setPdfPages(null);
                  setSourceName('');
                  clearResults();
                }}
              >
                Clear source document
              </Button>
              <details>
                <summary>Read extracted text</summary>
                <pre className="semantic-source-preview">
                  {pdfPages.map((page) => `Page ${page.page}\n${page.text}`).join('\n\n')}
                </pre>
              </details>
            </>
          ) : (
            <div className="semantic-field">
              <label htmlFor="semantic-source">
                {mode === 'similarity' ? 'First text' : 'Source text'}
              </label>
              <textarea
                id="semantic-source"
                value={source}
                maxLength={mode === 'similarity' ? 800 : 64000}
                disabled={busy}
                onChange={(event) => {
                  setSource(event.target.value);
                  setSourceName('');
                  clearResults();
                }}
                placeholder={
                  mode === 'similarity'
                    ? 'A short passage to compare…'
                    : 'Paste source text, or choose a document above…'
                }
              />
            </div>
          )}
        </section>
        <section className="tool-panel">
          <h2>{mode === 'similarity' ? 'Compare meaning' : 'Find a passage'}</h2>
          <div className="semantic-field">
            <label htmlFor="semantic-query">
              {mode === 'similarity' ? 'Second text' : 'Search query'}
            </label>
            <textarea
              id="semantic-query"
              value={other}
              maxLength={800}
              disabled={busy}
              onChange={(event) => {
                setOther(event.target.value);
                clearResults();
              }}
              placeholder={
                mode === 'similarity' ? 'A second passage…' : 'What are you looking for?'
              }
            />
          </div>
          <p className="semantic-help">
            {mode === 'similarity'
              ? 'Compare short texts of up to 800 characters each. Shared vocabulary and opposite claims can still receive a high score.'
              : 'Search up to 64,000 characters / 128 passages. Results are ranked by meaning; check the cited source text.'}
          </p>
          <p className="semantic-help">
            The English model reads at most 256 tokens per passage. Scores measure semantic
            closeness and are not confidence probabilities.
          </p>
        </section>
      </div>
      <section className="tool-action-bar" aria-label="AI actions">
        <div>
          <p role="status">{status}</p>
          {error ? (
            <p role="alert" className="text-danger">
              {error}
            </p>
          ) : null}
        </div>
        <div className="tool-actions">
          <Button disabled={!ready} onClick={() => void run()}>
            {mode === 'similarity' ? 'Compare texts' : 'Search document'}
          </Button>
          {busy ? (
            <Button variant="danger" onClick={() => active.current?.abort()}>
              Cancel AI action
            </Button>
          ) : null}
        </div>
      </section>
      {score !== null ? (
        <section className="tool-panel semantic-result" aria-label="Similarity result">
          <h2>Semantic similarity</h2>
          <strong className="semantic-score">{score.toFixed(3)}</strong>
          <meter min={-1} max={1} value={score} aria-label="Semantic similarity score" />
          <p>
            Values closer to 1 indicate more similar meanings. Compare this result with the two
            original passages.
          </p>
        </section>
      ) : null}
      {hits ? (
        <section className="semantic-results" aria-label="Search results">
          <h2>Related source passages</h2>
          <ol>
            {hits.map((hit) => (
              <li className="tool-panel" key={`${hit.page ?? 0}-${hit.start}`}>
                <div className="semantic-citation">
                  <strong>{hit.page ? `Page ${hit.page}` : `Passage ${hit.sourceIndex}`}</strong>
                  <span>Semantic score {hit.score.toFixed(3)}</span>
                </div>
                <blockquote>{hit.text}</blockquote>
              </li>
            ))}
          </ol>
        </section>
      ) : null}
      <details className="merge-notes">
        <summary>Model limits and browser support</summary>
        <ul>
          {limitations.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
        <p>
          No generated answers or summaries are produced by this model. Document chat and summary
          have separate quality gates.
        </p>
      </details>
    </div>
  );
}
