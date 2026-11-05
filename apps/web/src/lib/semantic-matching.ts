export type SourcePage = { page?: number; text: string };
export type SourcePassage = { page?: number; text: string; start: number; end: number };
export function sourcePassages(pages: SourcePage[]): SourcePassage[] {
  if (pages.reduce((sum, page) => sum + page.text.length, 0) > 64000)
    throw new Error('Use up to 64,000 characters of source text.');
  const passages: SourcePassage[] = [];
  for (const page of pages) {
    for (let start = 0; start < page.text.length;) {
      let end = Math.min(start + 800, page.text.length);
      if (end < page.text.length) {
        const space = page.text.lastIndexOf(' ', end);
        if (space > start + 400) end = space;
      }
      if (
        end < page.text.length &&
        page.text.charCodeAt(end - 1) >= 0xd800 &&
        page.text.charCodeAt(end - 1) <= 0xdbff &&
        page.text.charCodeAt(end) >= 0xdc00 &&
        page.text.charCodeAt(end) <= 0xdfff
      )
        end--;
      const text = page.text.slice(start, end);
      if (text.trim()) passages.push({ page: page.page, text, start, end });
      if (passages.length > 128)
        throw new Error('Use a shorter document: at most 128 passages are supported.');
      start = end;
    }
  }
  if (!passages.length)
    throw new Error(
      'No text was found. Scanned PDFs need OCR, which this tool does not provide yet.',
    );
  return passages;
}
export function semanticSimilarity(a: number[], b: number[]): number {
  if (
    a.length !== 384 ||
    b.length !== 384 ||
    a.some((n) => !Number.isFinite(n)) ||
    b.some((n) => !Number.isFinite(n))
  )
    throw new Error('Invalid sentence embeddings.');
  return Math.max(
    -1,
    Math.min(
      1,
      a.reduce((sum, n, index) => sum + n * b[index]!, 0),
    ),
  );
}
