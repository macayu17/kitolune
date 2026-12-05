import type { ScreenshotDesign } from './screenshot-project';

export const screenshotBackgrounds = [
  { name: 'Mist', color: '#dce4ed', secondary: '#b6bdcf', mode: 'gradient' },
  { name: 'Sage', color: '#dfe8d8', secondary: '#92ad9a', mode: 'gradient' },
  { name: 'Sand', color: '#f6ead8', secondary: '#d0ad8b', mode: 'gradient' },
  { name: 'Ink', color: '#293443', secondary: '#111720', mode: 'gradient' },
  { name: 'Dawn', color: '#f8e3db', secondary: '#c8a8ba', mode: 'mesh' },
  { name: 'Glacier', color: '#dcebf0', secondary: '#7497af', mode: 'mesh' },
  { name: 'Terracotta', color: '#ead2bc', secondary: '#ba7860', mode: 'radial' },
  { name: 'Midnight', color: '#34466a', secondary: '#101b31', mode: 'radial' },
  { name: 'Lilac', color: '#ebe5f3', secondary: '#b4a3c6', mode: 'mesh' },
  { name: 'Forest', color: '#566f62', secondary: '#1d332e', mode: 'gradient' },
  { name: 'Butter', color: '#fcf3cf', secondary: '#ddbf7d', mode: 'radial' },
  { name: 'Porcelain', color: '#f1f0ed', secondary: '#d8d6d0', mode: 'mesh' },
] satisfies Array<{
  name: string;
  color: string;
  secondary: string;
  mode: ScreenshotDesign['background'];
}>;

export const screenshotLooks = [
  {
    name: 'Editorial',
    description: 'Warm paper, a quiet shadow.',
    background: 'Sand',
    frame: 'polaroid',
    tilt: -3,
    texture: 'grain',
  },
  {
    name: 'Product launch',
    description: 'Cool light with a dark window.',
    background: 'Glacier',
    frame: 'browser-dark',
    tilt: 0,
    texture: 'none',
  },
  {
    name: 'Soft glass',
    description: 'A light-catching translucent edge.',
    background: 'Dawn',
    frame: 'glass',
    tilt: 4,
    texture: 'grain',
  },
  {
    name: 'Night desk',
    description: 'A metal laptop on a deep backdrop.',
    background: 'Midnight',
    frame: 'laptop',
    tilt: -4,
    texture: 'none',
  },
  {
    name: 'Pocket',
    description: 'A clean, unbranded phone frame.',
    background: 'Sage',
    frame: 'phone',
    tilt: 5,
    texture: 'none',
  },
  {
    name: 'Minimal',
    description: 'Just the image, with room to breathe.',
    background: 'Porcelain',
    frame: 'none',
    tilt: 0,
    texture: 'none',
  },
] satisfies Array<{
  name: string;
  description: string;
  background: string;
  frame: ScreenshotDesign['frame'];
  tilt: number;
  texture: ScreenshotDesign['texture'];
}>;

export function applyScreenshotLook(name: string, d: ScreenshotDesign): ScreenshotDesign {
  const look = screenshotLooks.find((l) => l.name === name);
  if (!look) return d;
  const bg = screenshotBackgrounds.find((b) => b.name === look.background)!;
  return {
    ...d,
    background: bg.mode,
    color: bg.color,
    secondary: bg.secondary,
    frame: look.frame,
    tilt: look.tilt,
    texture: look.texture,
    textureAmount: 8,
    gradientAngle: 135,
    padding: Math.round(Math.min(d.width, d.height) * 0.08),
    radius: 20,
    shadow: 40,
    shadowOffset: 14,
    shadowOpacity: 22,
    shadowColor: '#172033',
    imageScale: 0.94,
    offsetX: 0,
    offsetY: 0,
  };
}

// Canvas sizes for common places a screenshot is posted.
export const canvasPresets = [
  ['1600x1000', 'Presentation · 8:5'],
  ['1920x1080', 'Wide · 16:9'],
  ['2560x1440', 'Desktop · 1440p'],
  ['1200x630', 'Link preview · 1200×630'],
  ['1600x900', 'X post · 16:9'],
  ['1500x500', 'X header · 3:1'],
  ['1200x627', 'LinkedIn post'],
  ['1584x396', 'LinkedIn banner · 4:1'],
  ['1080x1080', 'Instagram square · 1:1'],
  ['1080x1350', 'Instagram portrait · 4:5'],
  ['1080x1920', 'Story or Reel · 9:16'],
  ['1280x720', 'YouTube thumbnail'],
  ['1270x760', 'Product Hunt gallery'],
  ['1600x1200', 'Dribbble shot · 4:3'],
] as const;
