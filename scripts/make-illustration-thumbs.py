"""Write the 240px illustration variants. Rerun after adding artwork; check:export enforces it."""
from pathlib import Path

from PIL import Image

ROOT = Path('apps/web/public/illustrations')
OUT = ROOT / '240'
total = 0
for source in ROOT.rglob('*.webp'):
    if OUT in source.parents:
        continue
    target = OUT / source.relative_to(ROOT)
    target.parent.mkdir(parents=True, exist_ok=True)
    image = Image.open(source)
    size = (240, round(image.height * 240 / image.width))
    image.resize(size, Image.Resampling.LANCZOS).save(target, quality=78, method=6)
    total += target.stat().st_size
print(f'{total // 1024} KB')
