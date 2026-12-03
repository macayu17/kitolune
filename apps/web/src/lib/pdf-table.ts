import { strToU8, zipSync } from 'fflate';
import { escapeXml } from './document-formats';

export type TableRun = { x: number; y: number; text: string };

export function parseDividers(value: string): number[] | null {
  if (!value.trim()) return [];
  const cells = value.split(',').map((cell) => cell.trim());
  const dividers = cells.map(Number);
  if (
    dividers.length > 11 ||
    cells.some((cell) => !/^(?:\d+)(?:\.\d+)?$/.test(cell)) ||
    dividers.some((point, index) => point <= (dividers[index - 1] ?? 0) || point >= 100)
  )
    return null;
  return dividers;
}

export function pageTable(
  runs: TableRun[],
  pageWidth: number,
  dividers: number[],
  tolerance: number,
) {
  const lines: { y: number; runs: TableRun[] }[] = [];
  const sorted = runs
    .filter(({ text, x, y }) => text.trim() && Number.isFinite(x) && Number.isFinite(y))
    .sort((a, b) => a.y - b.y || a.x - b.x);
  for (const run of sorted) {
    const row = lines.at(-1);
    if (row && run.y - row.y <= tolerance) row.runs.push(run);
    else lines.push({ y: run.y, runs: [run] });
  }
  return lines.map(({ runs }) => {
    const cells: string[][] = Array.from({ length: dividers.length + 1 }, () => []);
    for (const run of runs.sort((a, b) => a.x - b.x)) {
      const index = dividers.findIndex((point) => (run.x / pageWidth) * 100 < point);
      cells[index < 0 ? dividers.length : index]!.push(run.text.replace(/\s+/g, ' ').trim());
    }
    return cells.map((cell) => cell.join(' '));
  });
}

export function rowsToCsv(rows: string[][]): string {
  return (
    rows
      .map((row) =>
        row
          .map((value) => {
            const literal = /^[\s\uFEFF]*[=+\-@]/.test(value.normalize('NFKC'))
              ? `'${value}`
              : value;
            return `"${literal.replaceAll('"', '""')}"`;
          })
          .join(','),
      )
      .join('\r\n') + '\r\n'
  );
}

export function rowsToXlsx(rows: string[][]): ArrayBuffer {
  const spreadsheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const relationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const packageRels = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const rowXml = rows
    .map(
      (row, index) =>
        `<row r="${index + 1}">${row
          .map(
            (value, column) =>
              `<c r="${String.fromCharCode(65 + column)}${index + 1}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`,
          )
          .join('')}</row>`,
    )
    .join('');
  const files = {
    '[Content_Types].xml': `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`,
    '_rels/.rels': `<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${relationship}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${spreadsheet}" xmlns:r="${relationship}"><sheets><sheet name="PDF table" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRels}"><Relationship Id="rId1" Type="${relationship}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${spreadsheet}"><sheetData>${rowXml}</sheetData></worksheet>`,
  };
  return Uint8Array.from(
    zipSync(Object.fromEntries(Object.entries(files).map(([name, xml]) => [name, strToU8(xml)]))),
  ).buffer;
}
