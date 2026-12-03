import { zipSync, strToU8 } from 'fflate';

// Conversions between plain document text and simple office/web formats. No layout engine:
// formatting is reduced to paragraphs, headings, lists and table rows.

export const escapeXml = (text: string) =>
  text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    // Characters XML 1.0 forbids would make Word refuse the file.
    // eslint-disable-next-line no-control-regex -- removing these control characters is the point
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '');

export type PageText = { page: number; text: string };

/** Split page text into paragraphs: blank lines separate them, wrapped lines are joined. */
export function paragraphs(text: string): string[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) =>
      block
        .replace(/-\n(?=\p{Ll})/gu, '')
        .replace(/\s*\n\s*/g, ' ')
        .trim(),
    )
    .filter(Boolean);
}

export function pagesToHtml(pages: PageText[], title: string): string {
  const body = pages
    .map(
      ({ page, text }) =>
        `<section id="page-${page}">\n<h2>Page ${page}</h2>\n${
          paragraphs(text)
            .map((para) => `<p>${escapeXml(para)}</p>`)
            .join('\n') || '<p><em>No text layer on this page.</em></p>'
        }\n</section>`,
    )
    .join('\n');
  return `<!DOCTYPE html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${escapeXml(title)}</title>\n<style>body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1rem/1.6 system-ui,sans-serif}h2{margin-top:2.5rem;font-size:1rem;color:#666}</style>\n</head>\n<body>\n<h1>${escapeXml(title)}</h1>\n${body}\n</body>\n</html>\n`;
}

/** A minimal, valid Office Open XML document: one paragraph per block, a page break per page. */
export function pagesToDocx(pages: PageText[], title: string): Uint8Array {
  const run = (text: string, bold = false) =>
    `<w:r>${bold ? '<w:rPr><w:b/><w:sz w:val="32"/></w:rPr>' : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
  const body = pages
    .map(({ text }, index) => {
      const paras = paragraphs(text);
      const breakBefore = index ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '';
      return (
        breakBefore +
        (paras.length ? paras : ['']).map((para) => `<w:p>${run(para)}</w:p>`).join('')
      );
    })
    .join('');
  const document = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p>${run(title, true)}</w:p>${body}<w:sectPr><w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1440" w:right="1440" w:bottom="1440" w:left="1440" w:header="720" w:footer="720" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  return zipSync(
    {
      '[Content_Types].xml': strToU8(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`,
      ),
      '_rels/.rels': strToU8(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
      ),
      'word/document.xml': strToU8(document),
    },
    { level: 6 },
  );
}

const stopWords = new Set(
  'a about above after again all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their theirs them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours'.split(
    ' ',
  ),
);

/**
 * Extractive summary: scores sentences by the frequency of their content words (TF with a
 * position bonus) and returns the best ones in their original order. No model, no network.
 */
export function summarize(text: string, count = 5): string[] {
  const sentences = paragraphs(text)
    .flatMap((para) => para.match(/[^.!?]+(?:[.!?]+["')\]]*|$)/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.split(/\s+/).length >= 5);
  if (sentences.length <= count) return sentences;
  const words = (sentence: string) =>
    (sentence.toLowerCase().match(/\p{L}[\p{L}'’-]*/gu) ?? []).filter(
      (word) => word.length > 2 && !stopWords.has(word),
    );
  const freq = new Map<string, number>();
  for (const sentence of sentences)
    for (const word of words(sentence)) freq.set(word, (freq.get(word) ?? 0) + 1);
  const top = Math.max(1, ...freq.values());
  const scored = sentences.map((sentence, index) => {
    const list = words(sentence);
    const score =
      list.reduce((sum, word) => sum + (freq.get(word) ?? 0) / top, 0) /
      Math.max(4, Math.sqrt(list.length) * 2);
    return { index, score: score * (index < 3 ? 1.25 : 1) };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .sort((a, b) => a.index - b.index)
    .map(({ index }) => sentences[index]!);
}

export function keywords(text: string, count = 8): string[] {
  const freq = new Map<string, number>();
  for (const word of text.toLowerCase().match(/\p{L}[\p{L}'’-]*/gu) ?? [])
    if (word.length > 3 && !stopWords.has(word)) freq.set(word, (freq.get(word) ?? 0) + 1);
  return [...freq]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([word]) => word);
}

/** Markdown, HTML or CSV source flattened to the plain text the text-to-PDF writer lays out. */
export function documentToPlainText(source: 'markdown' | 'html' | 'csv', input: string): string {
  if (source === 'html')
    return input
      .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, '')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>|<\/(p|div|h\d|tr|li|ul|ol|table|blockquote)>/gi, '\n')
      .replace(/<h\d[^>]*>/gi, '\n\n')
      .replace(/<\/t[dh]>/gi, '    ')
      .replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, '&')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  if (source === 'markdown')
    return input
      .replace(/```[^\n]*\n([\s\S]*?)```/g, (_, code: string) => code.replace(/^/gm, '    '))
      .replace(/^#{1,6}[ \t]+(.+?)[ \t]*#*$/gm, (_, heading: string) => `\n${heading.toUpperCase()}`)
      .replace(/^[ \t]*[-*+][ \t]+\[( |x)\][ \t]+/gim, (match) => (/x/i.test(match) ? '[x] ' : '[ ] '))
      .replace(/^([ \t]*)[-*+][ \t]+/gm, '$1• ')
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '[image: $1]')
      .replace(/\[([^\]]+)\]\(([^)\s]+)[^)]*\)/g, '$1 ($2)')
      .replace(/\*\*(.+?)\*\*|(?<!\w)__(.+?)__(?!\w)/g, '$1$2')
      .replace(/\*(.+?)\*|(?<!\w)_(.+?)_(?!\w)/g, '$1$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/^>[ \t]?/gm, '  ')
      .replace(/^[ \t]*([-*_])\1{2,}[ \t]*$/gm, '------------')
      .replace(/^\|?[ \t]*:?-{3,}.*$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  const rows = input
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => {
      const cells: string[] = [];
      let cell = '';
      let quoted = false;
      for (let index = 0; index < line.length; index += 1) {
        const char = line[index]!;
        if (char === '"' && quoted && line[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else if (char === '"') quoted = !quoted;
        else if (char === ',' && !quoted) {
          cells.push(cell.trim());
          cell = '';
        } else cell += char;
      }
      return [...cells, cell.trim()];
    });
  const widths = rows[0]?.map((_, column) =>
    Math.min(28, Math.max(...rows.map((row) => (row[column] ?? '').length))),
  );
  if (!widths) return '';
  const format = (row: string[]) =>
    widths
      .map((width, column) => {
        const value = row[column] ?? '';
        return (value.length > width ? `${value.slice(0, width - 1)}…` : value).padEnd(width);
      })
      .join('  ')
      .trimEnd();
  return [
    format(rows[0]!),
    widths.map((width) => '-'.repeat(width)).join('  '),
    ...rows.slice(1).map(format),
  ].join('\n');
}
