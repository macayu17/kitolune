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
  { name: 'Peach', color: '#ffd6c2', secondary: '#f59e8b', mode: 'gradient' },
  { name: 'Cotton', color: '#fbe3f1', secondary: '#c9b6f2', mode: 'gradient' },
  { name: 'Lagoon', color: '#c8f1ef', secondary: '#6cc3d5', mode: 'gradient' },
  { name: 'Citrus', color: '#fff3b0', secondary: '#ffb36b', mode: 'gradient' },
  { name: 'Mint', color: '#dcfce7', secondary: '#86efac', mode: 'gradient' },
  { name: 'Sky', color: '#e0f2fe', secondary: '#7dd3fc', mode: 'gradient' },
  { name: 'Blush', color: '#ffe4e6', secondary: '#fda4af', mode: 'gradient' },
  { name: 'Lavender', color: '#ede9fe', secondary: '#a78bfa', mode: 'gradient' },
  { name: 'Linen', color: '#faf5ef', secondary: '#e7d8c4', mode: 'gradient' },
  { name: 'Pearl', color: '#f8fafc', secondary: '#cbd5e1', mode: 'gradient' },
  { name: 'Apricot', color: '#ffedd5', secondary: '#fdba74', mode: 'gradient' },
  { name: 'Seafoam', color: '#ccfbf1', secondary: '#5eead4', mode: 'gradient' },
  { name: 'Sunset', color: '#ff7e5f', secondary: '#feb47b', mode: 'gradient' },
  { name: 'Ember', color: '#f83600', secondary: '#f9d423', mode: 'gradient' },
  { name: 'Grape', color: '#7f00ff', secondary: '#e100ff', mode: 'gradient' },
  { name: 'Ocean', color: '#2193b0', secondary: '#6dd5ed', mode: 'gradient' },
  { name: 'Aurora', color: '#00c9a7', secondary: '#845ec2', mode: 'gradient' },
  { name: 'Candy', color: '#ff6a88', secondary: '#ff99ac', mode: 'gradient' },
  { name: 'Electric', color: '#4776e6', secondary: '#8e54e9', mode: 'gradient' },
  { name: 'Lime', color: '#a8e063', secondary: '#56ab2f', mode: 'gradient' },
  { name: 'Flamingo', color: '#f857a6', secondary: '#ff5858', mode: 'gradient' },
  { name: 'Tropic', color: '#11998e', secondary: '#38ef7d', mode: 'gradient' },
  { name: 'Royal', color: '#141e30', secondary: '#243b55', mode: 'gradient' },
  { name: 'Magenta', color: '#c471f5', secondary: '#fa71cd', mode: 'gradient' },
  { name: 'Cobalt', color: '#0052d4', secondary: '#65c7f7', mode: 'gradient' },
  { name: 'Mango', color: '#ffe259', secondary: '#ffa751', mode: 'gradient' },
  { name: 'Berry', color: '#8e2de2', secondary: '#4a00e0', mode: 'gradient' },
  { name: 'Coral', color: '#ff9966', secondary: '#ff5e62', mode: 'gradient' },
  { name: 'Neon', color: '#12c2e9', secondary: '#f64f59', mode: 'gradient' },
  { name: 'Jade', color: '#0f9b8e', secondary: '#1d4350', mode: 'gradient' },
  { name: 'Halo', color: '#fdfbfb', secondary: '#c3cfe2', mode: 'radial' },
  { name: 'Solar', color: '#fceabb', secondary: '#f8b500', mode: 'radial' },
  { name: 'Rose glow', color: '#ffdde1', secondary: '#ee9ca7', mode: 'radial' },
  { name: 'Deep sea', color: '#1cb5e0', secondary: '#000046', mode: 'radial' },
  { name: 'Nebula', color: '#cc2b5e', secondary: '#2b1055', mode: 'radial' },
  { name: 'Spotlight', color: '#3a3f4b', secondary: '#0b0d12', mode: 'radial' },
  { name: 'Ultraviolet', color: '#7b4397', secondary: '#1c0f2e', mode: 'radial' },
  { name: 'Moss', color: '#a8c0a0', secondary: '#2f4a3a', mode: 'radial' },
  { name: 'Prism', color: '#c2e9fb', secondary: '#a18cd1', mode: 'mesh' },
  { name: 'Sorbet', color: '#fbc2eb', secondary: '#f6a07a', mode: 'mesh' },
  { name: 'Lagoon mesh', color: '#a1ffce', secondary: '#3fa7d6', mode: 'mesh' },
  { name: 'Iris', color: '#e0c3fc', secondary: '#8ec5fc', mode: 'mesh' },
  { name: 'Honey', color: '#fff1c1', secondary: '#f5a25d', mode: 'mesh' },
  { name: 'Velvet', color: '#4b1d52', secondary: '#d5336f', mode: 'mesh' },
  { name: 'Storm', color: '#4b6cb7', secondary: '#182848', mode: 'mesh' },
  { name: 'Opal', color: '#e8f0ff', secondary: '#9fb7e8', mode: 'mesh' },
  { name: 'Rosewater', color: '#ffe5ec', secondary: '#ff8fab', mode: 'mesh' },
  { name: 'Pine', color: '#2c5f4a', secondary: '#0d2018', mode: 'mesh' },
  { name: 'Peacock', color: '#3a7bd5', secondary: '#00d2ff', mode: 'mesh' },
  { name: 'Plum', color: '#5b247a', secondary: '#1bcedf', mode: 'mesh' },
  { name: 'Graphite', color: '#2b2f36', secondary: '#16181d', mode: 'gradient' },
  { name: 'Obsidian', color: '#0f1115', secondary: '#0f1115', mode: 'solid' },
  { name: 'Navy', color: '#1e2a44', secondary: '#1e2a44', mode: 'solid' },
  { name: 'Charcoal', color: '#1f2023', secondary: '#3a3b40', mode: 'gradient' },
  { name: 'Espresso', color: '#3b2a24', secondary: '#1c130f', mode: 'gradient' },
  { name: 'Night violet', color: '#2a1b3d', secondary: '#0e0a17', mode: 'gradient' },
  { name: 'Paper', color: '#ffffff', secondary: '#ffffff', mode: 'solid' },
  { name: 'Snow', color: '#f4f6f8', secondary: '#f4f6f8', mode: 'solid' },
  { name: 'Cream', color: '#fbf6ea', secondary: '#fbf6ea', mode: 'solid' },
  { name: 'Stone', color: '#e7e5e4', secondary: '#e7e5e4', mode: 'solid' },
  { name: 'Bubblegum', color: '#ffd1e8', secondary: '#ffd1e8', mode: 'solid' },
  { name: 'Pistachio', color: '#dff0d8', secondary: '#dff0d8', mode: 'solid' },
  { name: 'Spectrum', color: '#ff5f6d', secondary: '#4f46e5', mode: 'conic' },
  { name: 'Candy wheel', color: '#f9a8d4', secondary: '#93c5fd', mode: 'conic' },
  { name: 'Citrus wheel', color: '#fde047', secondary: '#fb7185', mode: 'conic' },
  { name: 'Ocean wheel', color: '#22d3ee', secondary: '#6366f1', mode: 'conic' },
  { name: 'Forest wheel', color: '#86efac', secondary: '#0f766e', mode: 'conic' },
  { name: 'Northern lights', color: '#22d3a6', secondary: '#7c3aed', mode: 'aurora' },
  { name: 'Ember aurora', color: '#f97316', secondary: '#db2777', mode: 'aurora' },
  { name: 'Ice aurora', color: '#38bdf8', secondary: '#a5b4fc', mode: 'aurora' },
  { name: 'Lime aurora', color: '#a3e635', secondary: '#0ea5e9', mode: 'aurora' },
  { name: 'Rose aurora', color: '#fb7185', secondary: '#c084fc', mode: 'aurora' },
  { name: 'Gold aurora', color: '#fbbf24', secondary: '#f43f5e', mode: 'aurora' },
  { name: 'Red light', color: '#ef233c', secondary: '#3a86ff', mode: 'streaks' },
  { name: 'Blue light', color: '#3a86ff', secondary: '#8338ec', mode: 'streaks' },
  { name: 'Sun light', color: '#ffbe0b', secondary: '#fb5607', mode: 'streaks' },
  { name: 'Mint light', color: '#2ec4b6', secondary: '#cbf3f0', mode: 'streaks' },
  { name: 'Pink light', color: '#ff006e', secondary: '#ffbe0b', mode: 'streaks' },
  { name: 'Violet light', color: '#9d4edd', secondary: '#48cae4', mode: 'streaks' },
  { name: 'Screenshot blur', color: '#000000', secondary: '#000000', mode: 'blurred' },
  { name: 'Screenshot haze', color: '#ffffff', secondary: '#ffffff', mode: 'blurred' },
  { name: 'Dusk', color: '#355c7d', secondary: '#c06c84', mode: 'gradient' },
  { name: 'Mojito', color: '#1d976c', secondary: '#93f9b9', mode: 'gradient' },
  { name: 'Hydrangea', color: '#a18cd1', secondary: '#fbc2eb', mode: 'gradient' },
  { name: 'Peony', color: '#ee9ca7', secondary: '#ffdde1', mode: 'gradient' },
  { name: 'Volcano', color: '#200122', secondary: '#6f0000', mode: 'gradient' },
  { name: 'Abyss', color: '#000428', secondary: '#004e92', mode: 'gradient' },
  { name: 'Matcha', color: '#c9d6a3', secondary: '#6b8f47', mode: 'radial' },
  { name: 'Lava lamp', color: '#ff4e50', secondary: '#1a0b2e', mode: 'radial' },
  { name: 'Moonlight', color: '#7f8fa6', secondary: '#0c1222', mode: 'radial' },
  { name: 'Cherry', color: '#eb3349', secondary: '#f45c43', mode: 'mesh' },
  { name: 'Lagoon night', color: '#0f2027', secondary: '#2c5364', mode: 'mesh' },
  { name: 'Mauve', color: '#e0b0ff', secondary: '#6a4c93', mode: 'mesh' },
  { name: 'Ink black', color: '#0a0a0a', secondary: '#0a0a0a', mode: 'solid' },
  { name: 'Signal red', color: '#ef4444', secondary: '#ef4444', mode: 'solid' },
  { name: 'Electric blue', color: '#2563eb', secondary: '#2563eb', mode: 'solid' },
  { name: 'Butter yellow', color: '#fde68a', secondary: '#fde68a', mode: 'solid' },
  { name: 'Lilac solid', color: '#ddd6fe', secondary: '#ddd6fe', mode: 'solid' },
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
  {
    name: 'Spotlight',
    description: 'Bold light streaks behind a glass edge.',
    background: 'Red light',
    frame: 'glass-dark',
    tilt: 0,
    texture: 'grain',
  },
  {
    name: 'Aurora',
    description: 'Glowing colour on near-black.',
    background: 'Northern lights',
    frame: 'neon',
    tilt: 0,
    texture: 'grain',
  },
  {
    name: 'Scrapbook',
    description: 'Taped to warm paper.',
    background: 'Cream',
    frame: 'tape',
    tilt: -2,
    texture: 'grain',
  },
  {
    name: 'Terminal',
    description: 'A dark shell window for code.',
    background: 'Abyss',
    frame: 'terminal',
    tilt: 0,
    texture: 'dots',
  },
  {
    name: 'Tablet',
    description: 'A tablet on a soft gradient.',
    background: 'Hydrangea',
    frame: 'tablet',
    tilt: 0,
    texture: 'none',
  },
  {
    name: 'Stacked',
    description: 'Cards stacked behind the shot.',
    background: 'Spectrum',
    frame: 'stack',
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

// 3D layouts. Rotations are in degrees; scale and offsets match the design fields.
export const screenshotLayouts = [
  { name: 'Default', rotateX: 0, rotateY: 0, tilt: 0, imageScale: 1, offsetX: 0, offsetY: 0 },
  { name: 'Tilt left', rotateX: 0, rotateY: 22, tilt: 0, imageScale: 0.95, offsetX: 0, offsetY: 0 },
  {
    name: 'Tilt right',
    rotateX: 0,
    rotateY: -22,
    tilt: 0,
    imageScale: 0.95,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Subtle left',
    rotateX: 4,
    rotateY: 10,
    tilt: 0,
    imageScale: 0.97,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Subtle right',
    rotateX: 4,
    rotateY: -10,
    tilt: 0,
    imageScale: 0.97,
    offsetX: 0,
    offsetY: 0,
  },
  { name: 'Lean back', rotateX: 24, rotateY: 0, tilt: 0, imageScale: 0.95, offsetX: 0, offsetY: 0 },
  {
    name: 'Lean forward',
    rotateX: -20,
    rotateY: 0,
    tilt: 0,
    imageScale: 0.95,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Dramatic left',
    rotateX: 14,
    rotateY: 30,
    tilt: -6,
    imageScale: 0.92,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Dramatic right',
    rotateX: 14,
    rotateY: -30,
    tilt: 6,
    imageScale: 0.92,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Isometric left',
    rotateX: 36,
    rotateY: 0,
    tilt: -30,
    imageScale: 0.9,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Isometric right',
    rotateX: 36,
    rotateY: 0,
    tilt: 30,
    imageScale: 0.9,
    offsetX: 0,
    offsetY: 0,
  },
  { name: 'Lay flat', rotateX: 42, rotateY: 0, tilt: 0, imageScale: 1, offsetX: 0, offsetY: 4 },
  {
    name: 'Hero left',
    rotateX: 8,
    rotateY: 18,
    tilt: 0,
    imageScale: 1.25,
    offsetX: 14,
    offsetY: 6,
  },
  {
    name: 'Hero right',
    rotateX: 8,
    rotateY: -18,
    tilt: 0,
    imageScale: 1.25,
    offsetX: -14,
    offsetY: 6,
  },
  {
    name: 'Zoom center',
    rotateX: 0,
    rotateY: 0,
    tilt: 0,
    imageScale: 1.35,
    offsetX: 0,
    offsetY: 0,
  },
  {
    name: 'Half bottom',
    rotateX: 0,
    rotateY: 0,
    tilt: 0,
    imageScale: 1.2,
    offsetX: 0,
    offsetY: 28,
  },
  { name: 'Half right', rotateX: 0, rotateY: 0, tilt: 0, imageScale: 1.2, offsetX: 30, offsetY: 0 },
  { name: 'Float tilt', rotateX: 0, rotateY: 0, tilt: -6, imageScale: 0.9, offsetX: 0, offsetY: 0 },
  { name: 'Half top', rotateX: 0, rotateY: 0, tilt: 0, imageScale: 1.2, offsetX: 0, offsetY: -28 },
  { name: 'Half left', rotateX: 0, rotateY: 0, tilt: 0, imageScale: 1.2, offsetX: -30, offsetY: 0 },
  {
    name: 'Corner peek',
    rotateX: 0,
    rotateY: 0,
    tilt: 0,
    imageScale: 1.3,
    offsetX: 22,
    offsetY: 22,
  },
  { name: 'Ramp', rotateX: 30, rotateY: 0, tilt: 0, imageScale: 1.05, offsetX: 0, offsetY: 8 },
  {
    name: 'Billboard',
    rotateX: -18,
    rotateY: 0,
    tilt: 0,
    imageScale: 0.95,
    offsetX: 0,
    offsetY: -4,
  },
  { name: 'Spin', rotateX: 12, rotateY: -30, tilt: 8, imageScale: 0.9, offsetX: 0, offsetY: 0 },
  { name: 'Small', rotateX: 0, rotateY: 0, tilt: 0, imageScale: 0.7, offsetX: 0, offsetY: 0 },
] satisfies Array<
  Pick<ScreenshotDesign, 'rotateX' | 'rotateY' | 'tilt' | 'imageScale' | 'offsetX' | 'offsetY'> & {
    name: string;
  }
>;

export const screenshotShadows = [
  { name: 'None', shadow: 0, shadowOpacity: 0, shadowOffset: 0 },
  { name: 'Hug', shadow: 10, shadowOpacity: 30, shadowOffset: 4 },
  { name: 'Soft', shadow: 40, shadowOpacity: 22, shadowOffset: 14 },
  { name: 'Strong', shadow: 70, shadowOpacity: 40, shadowOffset: 34 },
  { name: 'Float', shadow: 90, shadowOpacity: 30, shadowOffset: 60 },
  { name: 'Halo', shadow: 80, shadowOpacity: 45, shadowOffset: 0 },
  { name: 'Hard', shadow: 1, shadowOpacity: 55, shadowOffset: 18 },
] satisfies Array<
  Pick<ScreenshotDesign, 'shadow' | 'shadowOpacity' | 'shadowOffset'> & { name: string }
>;

export const screenshotFrames = [
  { group: 'Image', frame: 'none', name: 'Default' },
  { group: 'Image', frame: 'glass', name: 'Glass light' },
  { group: 'Image', frame: 'glass-dark', name: 'Glass dark' },
  { group: 'Image', frame: 'outline', name: 'Outline' },
  { group: 'Image', frame: 'border', name: 'Border' },
  { group: 'Image', frame: 'border-dark', name: 'Border dark' },
  { group: 'Image', frame: 'polaroid', name: 'Polaroid' },
  { group: 'Image', frame: 'stack', name: 'Stack' },
  { group: 'Image', frame: 'neon', name: 'Neon' },
  { group: 'Image', frame: 'tape', name: 'Tape' },
  { group: 'Browser', frame: 'browser', name: 'Browser light' },
  { group: 'Browser', frame: 'browser-dark', name: 'Browser dark' },
  { group: 'Browser', frame: 'desktop', name: 'Window light' },
  { group: 'Browser', frame: 'desktop-dark', name: 'Window dark' },
  { group: 'Browser', frame: 'terminal', name: 'Terminal' },
  { group: 'Device', frame: 'phone', name: 'Phone' },
  { group: 'Device', frame: 'laptop', name: 'Laptop' },
  { group: 'Device', frame: 'tablet', name: 'Tablet' },
] satisfies Array<{
  group: 'Image' | 'Browser' | 'Device';
  frame: ScreenshotDesign['frame'];
  name: string;
}>;

// CSS that approximates a background, for swatches and the empty canvas.
export function backgroundCss(
  b: { mode: ScreenshotDesign['background']; color: string; secondary: string },
  angle = 135,
) {
  const { color: a, secondary: c } = b;
  switch (b.mode) {
    case 'solid':
      return a;
    case 'radial':
      return `radial-gradient(circle at 30% 20%, ${a}, ${c} 80%)`;
    case 'mesh':
      return `radial-gradient(circle at 15% 90%, #ffffff88, transparent 55%), radial-gradient(circle at 85% 15%, ${c}, transparent 70%), ${a}`;
    case 'conic':
      return `conic-gradient(from ${angle}deg, ${a}, ${c}, ${a})`;
    case 'aurora':
      return `radial-gradient(circle at 15% 20%, ${a}dd, transparent 60%), radial-gradient(circle at 90% 35%, ${c}dd, transparent 60%), radial-gradient(circle at 50% 105%, ${a}99, transparent 55%), #07080c`;
    case 'streaks':
      return `linear-gradient(${angle - 90}deg, transparent 20%, ${c}aa 27%, transparent 34%, transparent 38%, ${a} 50%, transparent 62%, transparent 66%, ${c}88 72%, transparent 78%), #08090d`;
    case 'blurred':
      return `linear-gradient(135deg, #94a3b8, #475569)`;
    case 'transparent':
      return 'repeating-conic-gradient(#8884 0 25%, transparent 0 50%) 0 0 / 12px 12px';
    default:
      return `linear-gradient(${angle}deg, ${a}, ${c})`;
  }
}
