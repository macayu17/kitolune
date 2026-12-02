const MAX_CHARACTERS = 1_048_576;
const MAX_ROWS = 10_000;
const MAX_COLUMNS = 256;

export function parseDelimited(input: string, delimiter = ','): string[][] {
  if (input.length > MAX_CHARACTERS) throw new Error('Input exceeds the 1 Mi-character limit.');
  const text = input.replace(/^\uFEFF/, '');
  if (!text) throw new Error('The table is empty.');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  let closed = false;
  const pushField = () => {
    row.push(field);
    if (row.length > MAX_COLUMNS) throw new Error('The table exceeds the 256-column limit.');
    field = '';
    closed = false;
  };
  const pushRow = () => {
    pushField();
    if (rows.length && row.length !== rows[0]!.length)
      throw new Error(`Row ${rows.length + 1} has a different column count.`);
    rows.push(row);
    if (rows.length > MAX_ROWS) throw new Error('The table exceeds the 10,000-row limit.');
    row = [];
  };
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
          closed = true;
        }
      } else field += char;
      continue;
    }
    if (char === delimiter) pushField();
    else if (char === '\r' || char === '\n') {
      pushRow();
      if (char === '\r' && text[index + 1] === '\n') index += 1;
    } else if (char === '"' && !field && !closed) quoted = true;
    else {
      if (closed || char === '"') throw new Error('Unexpected character beside a quoted field.');
      field += char;
    }
  }
  if (quoted) throw new Error('A quoted field is not closed.');
  if (field || closed || row.length || !/[\r\n]$/.test(text)) pushRow();
  return rows;
}

export function writeDelimited(rows: string[][], delimiter = ','): string {
  return rows
    .map((row) =>
      row
        .map((cell) =>
          (row.length === 1 && cell === '') ||
          cell.startsWith('\uFEFF') ||
          cell.includes(delimiter) ||
          /["\r\n]/.test(cell)
            ? `"${cell.replaceAll('"', '""')}"`
            : cell,
        )
        .join(delimiter),
    )
    .join('\r\n');
}

export function readJsonTable(text: string): string[][] {
  if (text.length > MAX_CHARACTERS) throw new Error('Input exceeds the 1 Mi-character limit.');
  const value: unknown = JSON.parse(text);
  if (
    !Array.isArray(value) ||
    !value.length ||
    value.some((row) => !row || typeof row !== 'object' || Array.isArray(row))
  )
    throw new Error('Use a nonempty JSON array of objects.');
  if (value.length >= MAX_ROWS) throw new Error('The table exceeds the 10,000-row limit.');
  const records = value as Record<string, unknown>[];
  const keys = [...new Set(records.flatMap(Object.keys))];
  if (!keys.length || keys.length > MAX_COLUMNS) throw new Error('Use between 1 and 256 columns.');
  return [
    keys,
    ...records.map((row) =>
      keys.map((key) => {
        const cell = row[key];
        return cell == null ? '' : typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
      }),
    ),
  ];
}

function separator(value: string | undefined): string {
  switch (value) {
    case 'comma':
      return ',';
    case 'tab':
      return '\t';
    case 'semicolon':
      return ';';
    case 'pipe':
      return '|';
    default:
      throw new Error('Choose a supported delimiter for both input and output.');
  }
}

function columnOrder(selection: string, width: number): number[] {
  const parts = selection.split(',', MAX_COLUMNS + 1).map((part) => part.trim());
  if (parts.length > width || parts.some((part) => !/^[1-9]\d{0,2}$/.test(part)))
    throw new Error(`Enter column numbers from 1 to ${width}, separated by commas.`);
  const indices = parts.map((part) => Number(part) - 1);
  if (indices.some((index) => index >= width))
    throw new Error(`Enter column numbers from 1 to ${width}, separated by commas.`);
  if (new Set(indices).size !== indices.length) throw new Error('List each column only once.');
  return indices;
}

function mergeTables(first: string[][], second: string[][]): string {
  const [header, ...rows] = second;
  if (header!.length !== first[0]!.length || header!.some((cell, i) => cell !== first[0]![i]))
    throw new Error('Both CSV files must have the same column names in the same order.');
  if (first.length + rows.length > MAX_ROWS)
    throw new Error('The merged table exceeds the 10,000-row limit.');
  return writeDelimited([...first, ...rows]);
}

export function runDataTool(
  id: string,
  text: string,
  second: string,
  values: Record<string, string>,
): string | undefined {
  if (id === 'json-to-csv') return writeDelimited(readJsonTable(text));
  if (id === 'csv-delimiter-converter')
    return writeDelimited(parseDelimited(text, separator(values.from)), separator(values.to));
  if (
    ![
      'csv-to-json',
      'tsv-to-csv',
      'csv-to-tsv',
      'csv-formatter',
      'csv-validator',
      'csv-duplicate-rows',
      'csv-sort-filter',
      'csv-analyzer',
      'csv-missing',
      'csv-column-picker',
      'csv-merge',
    ].includes(id)
  )
    return undefined;
  if (id === 'csv-merge' && text.length + second.length > MAX_CHARACTERS)
    throw new Error('The two inputs together exceed the 1 Mi-character limit.');
  const table = parseDelimited(text, id === 'tsv-to-csv' ? '\t' : ',');
  const [header, ...rows] = table;
  if (id === 'csv-merge') {
    if (!second) throw new Error('Enter the second CSV to merge.');
    return mergeTables(table, parseDelimited(second));
  }
  if (id === 'csv-column-picker') {
    const indices = columnOrder(values.columns ?? '', header!.length);
    return writeDelimited(table.map((row) => indices.map((index) => row[index]!)));
  }
  if (id === 'csv-analyzer' || id === 'csv-missing') {
    const emptyByColumn = header!.map(() => 0);
    for (const row of rows) {
      row.forEach((cell, index) => {
        if (cell === '') emptyByColumn[index]! += 1;
      });
    }
    if (id === 'csv-missing') {
      return [
        `Data rows: ${rows.length}`,
        ...header!.map(
          (name, index) => `${index + 1}. ${JSON.stringify(name)}: ${emptyByColumn[index]} empty`,
        ),
      ].join('\n');
    }
    const emptyCells = emptyByColumn.reduce((sum, count) => sum + count, 0);
    const distinctRows = new Set(rows.map((row) => JSON.stringify(row))).size;
    return [
      `Data rows: ${rows.length}`,
      `Columns: ${header!.length}`,
      `Empty cells: ${emptyCells}`,
      `Repeated rows: ${rows.length - distinctRows}`,
    ].join('\n');
  }
  if (id === 'csv-to-json') {
    if (header!.some((key) => !key) || new Set(header).size !== header!.length)
      throw new Error('JSON property names must be nonempty and unique.');
    return JSON.stringify(
      rows.map((row) => Object.fromEntries(header!.map((key, index) => [key, row[index]!]))),
      null,
      2,
    );
  }
  if (id === 'csv-validator')
    return `Valid CSV, ${rows.length} data rows and ${header!.length} columns.`;
  if (id === 'csv-sort-filter')
    return writeDelimited([header!, ...rows.sort((a, b) => a[0]!.localeCompare(b[0]!))]);
  if (id === 'csv-duplicate-rows') {
    const seen = new Set<string>();
    const duplicates = rows.filter((row) => {
      const key = JSON.stringify(row);
      if (seen.has(key)) return true;
      seen.add(key);
      return false;
    });
    return duplicates.length ? writeDelimited([header!, ...duplicates]) : 'No duplicate rows.';
  }
  return writeDelimited(table, id === 'csv-to-tsv' ? '\t' : ',');
}
