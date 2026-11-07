import generatedArtwork from './tool-artwork-manifest.json';

const overrides: Record<string, string> = generatedArtwork;
const categories = new Set([
  'pdf',
  'images',
  'text',
  'files',
  'developer',
  'data',
  'design',
  'utilities',
  'business',
  'security',
  'media',
  'social',
]);
const artwork: Record<string, string> = {
  'merge-pdf': 'merge',
  'compress-pdf': 'compress',
  'split-pdf': 'split',
  'images-to-pdf': 'images',
  'extract-pdf-pages': 'extract',
  'rotate-pdf': 'rotate',
};

export const artworkThumb = (src: string) => src.replace('/illustrations/', '/illustrations/240/');

export function toolArtwork(id: string, category = 'pdf'): string {
  let asset = overrides[id] ?? artwork[id];
  if (!asset && category === 'pdf') {
    if (/split/.test(id)) asset = 'split';
    else if (/merge|alternate-mix/.test(id)) asset = 'merge';
    else if (/rotate|flip/.test(id)) asset = 'rotate';
    else if (/extract|delete.*page/.test(id)) asset = 'extract';
    else if (/encrypt|unlock|password|redact|protect/.test(id)) asset = 'category-security';
  }
  return `/illustrations/${asset ?? `category-${categories.has(category) ? category : 'files'}`}.webp`;
}
