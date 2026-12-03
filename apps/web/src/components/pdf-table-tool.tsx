'use client';

import { useState } from 'react';
import { JobError } from '@kitolune/processing-core';
import { parsePageSelection } from '@kitolune/pdf-engine/page-plan';
import { extractPdfTableRuns } from '@/lib/page-preview';
import { pageTable, parseDividers, rowsToCsv, rowsToXlsx } from '@/lib/pdf-table';
import { usePageFrame } from './adjust-preview';
import { usePdfFile } from './pdf-session';
import { StudioFileTool } from './studio-file-tool';

function ColumnPreview({ page, dividers }: { page: number; dividers: number[] }) {
  const { file } = usePdfFile();
  const { frame, status } = usePageFrame(file, page);
  if (!frame)
    return (
      <p role="status" className="text-sm text-muted">
        {status === 'unavailable' ? 'Preview unavailable.' : 'Preparing page preview…'}
      </p>
    );
  return (
    <figure className="relative mx-auto w-full max-w-md overflow-hidden rounded-control border border-line">
      <img
        src={frame.url}
        alt={`Column preview for page ${page + 1}`}
        className="block h-auto w-full"
      />
      {dividers.map((point) => (
        <span
          key={point}
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 border-l-2 border-dashed border-accent"
          style={{ left: `${point}%` }}
        />
      ))}
    </figure>
  );
}

export function PdfTableTool({ limitations }: { limitations: string[] }) {
  const [count, setCount] = useState(0);
  const [ranges, setRanges] = useState('1');
  const [input, setInput] = useState('50');
  const [format, setFormat] = useState<'csv' | 'xlsx'>('csv');
  const [rows, setRows] = useState<string[][]>([]);
  const boundaries = parseDividers(input);
  const [tolerance, setTolerance] = useState(5);
  let pages: number[] = [];
  let problem = '';
  if (count) {
    try {
      pages = parsePageSelection(count, ranges);
      if (pages.length > 10) problem = 'Choose up to 10 pages at a time.';
    } catch {
      problem = 'Choose page numbers or ranges within the PDF.';
    }
  }
  if (!boundaries) problem = 'Enter up to 11 ascending column dividers between 0 and 100.';
  return (
    <StudioFileTool
      limitations={limitations}
      action="Extract table"
      cancelName="extraction"
      downloadLabel={format === 'csv' ? 'Download CSV' : 'Download Excel workbook'}
      confirmTitle="Clear the extracted table?"
      ready={!!pages.length && !problem}
      onFile={(next) => {
        setCount(next);
        setRanges('1');
        setRows([]);
      }}
      run={async (file, signal) => {
        if (!boundaries) throw new JobError('invalid-input', 'Choose the column dividers.');
        const read = await extractPdfTableRuns(file, pages, signal);
        signal.throwIfAborted();
        if (!read) throw new Error('This browser could not read the PDF text layer.');
        const table = read.flatMap(({ width, runs }) =>
          pageTable(runs, width, boundaries, tolerance),
        );
        if (!table.length)
          throw new JobError(
            'invalid-input',
            'No selectable text was found on these pages. Try OCR first.',
          );
        if (table.length > 2_000 || table.some((row) => row.some((cell) => cell.length > 4_000)))
          throw new JobError('invalid-input', 'The table is too large. Choose fewer pages.');
        setRows(table.slice(0, 24));
        const type =
          format === 'csv'
            ? 'text/csv;charset=utf-8'
            : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        const blob = new Blob([format === 'csv' ? rowsToCsv(table) : rowsToXlsx(table)], { type });
        return {
          blob,
          name: `pdf-table.${format}`,
          detail: `${table.length} ${table.length === 1 ? 'row' : 'rows'} ready.`,
        };
      }}
    >
      {count ? (
        <div className="min-w-0 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="tool-option-field">
              Pages
              <input
                value={ranges}
                maxLength={96}
                onChange={(event) => {
                  setRanges(event.target.value);
                  setRows([]);
                }}
              />
            </label>
            <label className="tool-option-field">
              Format
              <select
                value={format}
                onChange={(event) => setFormat(event.target.value as typeof format)}
              >
                <option value="csv">CSV</option>
                <option value="xlsx">Excel workbook</option>
              </select>
            </label>
          </div>
          <label className="tool-option-field">
            Column dividers (%)
            <input
              value={input}
              maxLength={90}
              onChange={(event) => {
                setInput(event.target.value);
                setRows([]);
              }}
            />
          </label>
          <p className="text-sm text-muted">
            For three columns, enter two dividers, such as 33, 67. Leave empty for one column.
          </p>
          <label className="tool-option-field">
            Row spacing tolerance ({tolerance} pt)
            <input
              type="range"
              min="1"
              max="14"
              value={tolerance}
              onChange={(event) => {
                setTolerance(Number(event.target.value));
                setRows([]);
              }}
            />
          </label>
          {problem ? (
            <p role="alert" className="text-danger">
              {problem}
            </p>
          ) : null}
          {pages[0] !== undefined && boundaries ? (
            <ColumnPreview page={pages[0]} dividers={boundaries} />
          ) : null}
          {rows.length ? (
            <div className="max-h-64 overflow-auto rounded-control border border-line">
              <table className="w-full text-sm">
                <caption className="p-2 text-left">Extracted rows (first 24)</caption>
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      {row.map((cell, column) => (
                        <td className="min-w-16 break-words border border-line p-2" key={column}>
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      ) : null}
    </StudioFileTool>
  );
}
