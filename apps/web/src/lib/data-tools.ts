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
          cell.includes(delimiter) || /["\r\n]/.test(cell)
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

export function runDataTool(id: string, text: string): string | undefined {
  if (id === 'json-to-csv') return writeDelimited(readJsonTable(text));
  if (
    ![
      'csv-to-json',
      'tsv-to-csv',
      'csv-to-tsv',
      'csv-formatter',
      'csv-validator',
      'csv-duplicate-rows',
      'csv-sort-filter',
    ].includes(id)
  )
    return undefined;
  const table = parseDelimited(text, id === 'tsv-to-csv' ? '\t' : ',');
  const [header, ...rows] = table;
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
