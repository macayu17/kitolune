"""Render the moon artwork from NASA's public LROC colour map. Run once; outputs are committed.

Source: NASA Scientific Visualization Studio, CGI Moon Kit (svs.gsfc.nasa.gov/4720).
Usage: python scripts/render-moon.py path/to/lroc_color_poles_1k.jpg
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path('apps/web/public/moon')


def render(texture, size, sun, ambient=0.012, gain=1.32):
    """Light a sphere of the given pixel size with a sun direction (x right, y up, z at viewer)."""
    scale = 3  # Supersample so the limb stays smooth.
    n = size * scale
    axis = (np.arange(n) + 0.5) / n * 2 - 1
    x, y = np.meshgrid(axis, -axis)
    r2 = x * x + y * y
    z = np.sqrt(np.clip(1 - r2, 0, 1))

    tilt = np.radians(-6.0)
    lat_y = y * np.cos(tilt) + z * np.sin(tilt)
    lat_z = -y * np.sin(tilt) + z * np.cos(tilt)
    lat = np.arcsin(np.clip(lat_y, -1, 1))
    lon = np.arctan2(x, lat_z)

    h, w = texture.shape[:2]
    u = ((lon / (2 * np.pi) + 0.5) * w).astype(int) % w
    v = np.clip(((0.5 - lat / np.pi) * h).astype(int), 0, h - 1)
    albedo = texture[v, u]

    sun = np.array(sun, dtype=float)
    sun /= np.linalg.norm(sun)
    lambert = np.clip(x * sun[0] + y * sun[1] + z * sun[2], 0, 1)
    # The moon's surface stays bright toward the limb, unlike a plain Lambert ball.
    light = lambert ** 0.72 + ambient
    rgb = np.clip(albedo * light[..., None] * gain, 0, 1)
    rgb = rgb ** (1 / 1.1)

    edge = np.clip((1 - np.sqrt(r2)) * n / 2, 0, 1)
    rgba = np.dstack([rgb, edge])
    image = Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA')
    return image.resize((size, size), Image.Resampling.LANCZOS)


def main():
    texture = np.asarray(Image.open(sys.argv[1]).convert('RGB'), dtype=float) / 255
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = {
        'moon.webp': (520, (0.42, 0.22, 0.88)),
        'phase-1.webp': (84, (0.84, 0.08, -0.54)),
        'phase-2.webp': (84, (1, 0.05, 0.02)),
        'phase-3.webp': (84, (0.12, 0.05, 1)),
    }
    for name, (size, sun) in jobs.items():
        render(texture, size, sun).save(OUT / name, 'WEBP', quality=86, method=6)
        print(name, (OUT / name).stat().st_size)


if __name__ == '__main__':
    main()
