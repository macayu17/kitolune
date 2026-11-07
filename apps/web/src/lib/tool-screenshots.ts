// Real captures of each tool using sample files, from e2e/capture-screenshots.spec.ts.
export const screenshotSize = { width: 960, height: 600 };

export const toolScreenshots: Readonly<
  Record<string, { src: string; alt: string; caption: string }>
> = {
  'merge-pdf': {
    src: '/screenshots/merge-pdf-done.webp',
    alt: 'Merge PDF with three sample files listed, a preview of the merged pages and a Download merged PDF button.',
    caption: 'Three sample PDFs merged in the browser, ready to check and download.',
  },
  'split-pdf': {
    src: '/screenshots/split-pdf.webp',
    alt: 'Split PDF with custom ranges 1-2 and 4-5 entered, showing two planned output PDFs and a Download split ZIP button.',
    caption: 'A five-page sample split into two PDFs with custom page ranges.',
  },
  'json-formatter': {
    src: '/screenshots/json-formatter.webp',
    alt: 'JSON formatter with one line of sample JSON as input and the indented result below it.',
    caption: 'One line of sample JSON, formatted and left unchanged in the input.',
  },
};
