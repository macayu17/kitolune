"""Independent Poppler/Pillow checks of the three synthetic benchmark renders."""
import json
import subprocess
import sys
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

root = Path(__file__).resolve().parents[1]
results = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / "benchmarks/results/2026-11-01"
artifacts = results / "artifacts"
artifacts.mkdir(parents=True, exist_ok=True)
rows = []
for fixture, page in [("simple_one_page", 1), ("mixed_20_pages", 2), ("large_250_pages", 3)]:
    source = root / "benchmarks/fixtures/generated" / f"{fixture}.pdf"
    target = artifacts / f"poppler-{fixture}"
    subprocess.run(["pdftoppm", "-f", str(page), "-singlefile", "-r", "72", "-png", str(source), str(target)], check=True, capture_output=True)
    reference = Image.open(target.with_suffix(".png")).convert("RGB")
    for engine in ("pdfium", "pdfjs"):
        actual = Image.open(results / "screenshots" / f"{engine}-{fixture}.png").convert("RGB")
        assert actual.size == reference.size == (612, 792), (engine, fixture, actual.size)
        mean_error = sum(ImageStat.Stat(ImageChops.difference(actual, reference)).mean) / 3
        dark_pixels = sum(count for value, count in enumerate(actual.convert("L").histogram()) if value < 230)
        assert dark_pixels > 10000, (engine, fixture, "blank or missing content")
        assert mean_error < 12, (engine, fixture, mean_error)
        rows.append({"fixture": fixture, "page": page, "engine": engine, "dimensions": list(actual.size), "meanAbsoluteChannelErrorVsPoppler": mean_error, "nonwhitePixels": dark_pixels})
report = {"reader": "Poppler pdftoppm, 72 DPI", "checks": rows, "limitations": ["Raster checks cover one representative text/vector/image page per required fixture, not every page or the complete fidelity corpus.", "Antialiasing and font substitution differ across engines. A coarse pixel threshold is not proof of universal visual fidelity."]}
(results / "visual-correctness.json").write_text(json.dumps(report, indent=2) + "\n", newline="\n")
print(json.dumps(report, indent=2))
