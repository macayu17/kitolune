import { unzipSync, strFromU8 } from 'fflate';
import { describe, expect, it } from 'vitest';
import {
  documentToPlainText,
  keywords,
  pagesToDocx,
  pagesToHtml,
  paragraphs,
  summarize,
} from './document-formats';

const pages = [
  {
    page: 1,
    text: 'Quarterly report\n\nRevenue grew by 12 percent.\nCosts stayed\nflat <safe> & sound.',
  },
  { page: 2, text: '' },
];

describe('document formats', () => {
  it('joins wrapped lines into paragraphs and de-hyphenates', () => {
    expect(paragraphs('one two\nthree\n\nfour-\nteen')).toEqual(['one two three', 'fourteen']);
  });

  it('writes a Word package with escaped text and a page break', () => {
    const files = unzipSync(pagesToDocx(pages, 'Report & notes'));
    expect(Object.keys(files).sort()).toEqual([
      '[Content_Types].xml',
      '_rels/.rels',
      'word/document.xml',
    ]);
    const xml = strFromU8(files['word/document.xml']!);
    expect(xml).toContain('Report &amp; notes');
    expect(xml).toContain('Costs stayed flat &lt;safe&gt; &amp; sound.');
    expect(xml).toContain('<w:br w:type="page"/>');
  });

  it('writes escaped HTML with a section per page', () => {
    const html = pagesToHtml(pages, '<b>x</b>');
    expect(html).toContain('<title>&lt;b&gt;x&lt;/b&gt;</title>');
    expect(html).toContain('<section id="page-2">');
    expect(html).not.toContain('<safe>');
  });

  it('picks representative sentences in document order', () => {
    const text = [
      'Solar panels convert sunlight into electricity for homes.',
      'My cat likes to sleep on the warm windowsill all afternoon.',
      'Solar electricity lowers home energy bills over many years.',
      'The weather was cloudy on Tuesday morning in the old town.',
      'Home solar panels need little maintenance and produce electricity quietly.',
    ].join(' ');
    const picked = summarize(text, 2);
    expect(picked).toHaveLength(2);
    expect(picked.every((sentence) => /solar/i.test(sentence))).toBe(true);
    expect(text.indexOf(picked[0]!)).toBeLessThan(text.indexOf(picked[1]!));
    expect(keywords(text)).toContain('solar');
  });

  it('flattens Markdown, HTML and CSV for the PDF writer', () => {
    expect(documentToPlainText('markdown', '# Title\n\n- **bold** [link](https://x.y)')).toBe(
      'TITLE\n\n• bold link (https://x.y)',
    );
    expect(
      documentToPlainText('html', '<h1>Hi</h1><ul><li>a &amp; b</li></ul><script>x</script>'),
    ).toBe('Hi\n\n• a & b');
    expect(documentToPlainText('csv', 'a,b\n"x, y",2').split('\n')).toEqual([
      'a     b',
      '----  -',
      'x, y  2',
    ]);
  });
});
