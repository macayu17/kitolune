import { describe, expect, it } from 'vitest';
import { toolGroup } from './tool-groups';

describe('tool workflow groups', () => {
  it('places PDF tools into the dashboard workflows', () => {
    const group = (id: string) => toolGroup({ id, category: 'pdf' });
    expect(group('merge-pdf')).toBe('Page management');
    expect(group('extract-pdf-pages')).toBe('Page management');
    expect(group('pdf-studio')).toBe('Page management');
    expect(group('watermark-pdf')).toBe('Edit & annotate');
    expect(group('sign-pdf')).toBe('Edit & annotate');
    expect(group('images-to-pdf')).toBe('Convert to PDF');
    expect(group('word-to-pdf')).toBe('Convert to PDF');
    expect(group('invoice-pdf')).toBe('Convert to PDF');
    expect(group('pdf-to-images')).toBe('Export & inspect');
    expect(group('pdf-to-word')).toBe('Export & inspect');
    expect(group('extract-pdf-text')).toBe('Export & inspect');
    expect(group('compress-pdf')).toBe('Repair & size');
    expect(group('edit-pdf-info')).toBe('Repair & size');
    expect(group('encrypt-pdf')).toBe('Security & privacy');
    expect(group('ocr-pdf')).toBe('Scan & workflow');
  });

  it('places image and text tools into families', () => {
    expect(toolGroup({ id: 'image-resize', category: 'images' })).toBe('Resize & arrange');
    expect(toolGroup({ id: 'image-compress', category: 'images' })).toBe('Convert & compress');
    expect(toolGroup({ id: 'image-format-inspector', category: 'images' })).toBe('Inspect');
    expect(toolGroup({ id: 'instagram-post', category: 'images' })).toBe('Frames');
    expect(toolGroup({ id: 'word-counter', category: 'text' })).toBe('Measure');
    expect(toolGroup({ id: 'case-converter', category: 'text' })).toBe('Edit text');
  });
});
