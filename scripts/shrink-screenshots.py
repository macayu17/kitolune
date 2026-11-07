"""Convert .bench/screenshots captures into the published WebP files."""
from pathlib import Path

from PIL import Image

OUT = Path('apps/web/public/screenshots')
OUT.mkdir(parents=True, exist_ok=True)
for name in ('merge-pdf', 'merge-pdf-done', 'split-pdf', 'json-formatter'):
    image = Image.open(f'.bench/screenshots/{name}.png').convert('RGB')
    image.resize((960, 600), Image.Resampling.LANCZOS).save(OUT / f'{name}.webp', quality=82, method=6)
    print(name, (OUT / f'{name}.webp').stat().st_size)
