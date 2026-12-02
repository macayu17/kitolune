"""Draw a paper-card illustration for tools that have no generated artwork yet.

Usage: python3 scripts/make-tool-cards.py id=GLYPH [id=GLYPH ...]
Writes apps/web/public/illustrations/tools/<id>.webp (480x320) and the 240px thumbnail,
skipping any tool that already has an illustration. Run sync-tool-artwork.mjs afterwards.
Requires ImageMagick 7 and the Noto Sans, Noto Sans Math and JetBrains Mono fonts.
"""

import hashlib
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'apps/web/public/illustrations'
FONTS = {
    'sans': '/usr/share/fonts/noto/NotoSans-Bold.ttf',
    'math': '/usr/share/fonts/noto/NotoSansMath-Regular.ttf',
    'mono': '/usr/share/fonts/TTF/JetBrainsMonoNerdFont-Bold.ttf',
    'symbols': '/usr/share/fonts/noto-cjk/NotoSansCJK-Bold.ttc',
}


def font_for(glyph: str) -> str:
    if any(0x1D400 <= ord(c) <= 0x1D7FF for c in glyph):
        return FONTS['math']
    if all(ord(c) >= 0x2460 for c in glyph if not c.isspace()):
        return FONTS['symbols']
    if not glyph.isascii():
        return FONTS['sans']
    return FONTS['mono'] if len(glyph) > 4 else FONTS['sans']
ACCENTS = ['#8f94d6', '#7c87c9', '#9aa86b', '#b39ad6', '#6f9fc0', '#c49a6c']


def card(tool: str, glyph: str) -> None:
    target = OUT / 'tools' / f'{tool}.webp'
    if target.exists():
        return
    seed = int(hashlib.sha256(tool.encode()).hexdigest(), 16)
    accent = ACCENTS[seed % len(ACCENTS)]
    tilt = (seed % 7) - 3
    font = font_for(glyph)
    size = 96 if len(glyph) <= 3 else 72 if len(glyph) <= 5 else 46 if len(glyph) <= 9 else 34
    subprocess.run([
        'magick', '-size', '480x320', 'xc:white',
        # back sheet, front sheet, header bar and tab
        '-fill', '#e6dcc8', '-draw', 'roundrectangle 104,56 392,296 22,22',
        '(', '-size', '480x320', 'xc:none',
        '-fill', '#00000022', '-draw', 'roundrectangle 92,52 380,290 22,22', '-blur', '0x10', ')',
        '-composite',
        '(', '-size', '480x320', 'xc:none',
        '-fill', '#f4ecdc', '-stroke', '#d9ccb2', '-strokewidth', '2',
        '-draw', 'roundrectangle 84,36 372,276 22,22',
        '-stroke', 'none', '-fill', accent, '-draw', 'roundrectangle 112,60 232,78 9,9',
        '-fill', '#d9ccb2', '-draw', 'roundrectangle 244,60 290,78 9,9',
        '-fill', '#9aa86b', '-draw', 'roundrectangle 300,232 352,256 10,10',
        '-font', font, '-pointsize', str(size), '-fill', '#33384a', '-gravity', 'center',
        '-annotate', '+0+12', glyph.replace('%', '%%'),
        '-distort', 'SRT', str(tilt), ')',
        '-composite', '-quality', '82', str(target),
    ], check=True)
    subprocess.run(['magick', str(target), '-resize', '240x160', '-quality', '80',
                    str(OUT / '240' / 'tools' / f'{tool}.webp')], check=True)


if __name__ == '__main__':
    for pair in sys.argv[1:]:
        tool, glyph = pair.split('=', 1)
        card(tool, glyph)
