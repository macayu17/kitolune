"""Synthetic font/form corpus and independent Poppler/Pillow verification."""
import argparse
import hashlib
import io
import json
import subprocess
from pathlib import Path

import reportlab
import PIL
import pypdf
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat
from pypdf import PdfReader, PdfWriter
from pypdf.generic import RectangleObject
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase import pdfdoc
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

ROOT = Path(__file__).resolve().parents[1]
GENERATED = ROOT / "benchmarks/fixtures/generated"


def sha256(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def command(*args):
    return subprocess.run(args, check=True, capture_output=True).stdout.decode("utf-8")


def generate(font_directory, output):
    GENERATED.mkdir(parents=True, exist_ok=True)
    output.mkdir(parents=True, exist_ok=True)
    fonts = []
    for style in ["Regular", "Bold", "Italic", "BoldItalic"]:
        file = font_directory / f"LiberationSans-{style}.ttf"
        pdfmetrics.registerFont(TTFont(style, str(file)))
        fonts.append({"file": file.name, "sha256": sha256(file)})
    license_file = font_directory / "LICENSE_LIBERATION"
    (output / "LICENSE_LIBERATION.txt").write_bytes(license_file.read_bytes())
    fixture = {"id": "embedded_fonts", "pages": []}
    pdf = canvas.Canvas(str(GENERATED / "embedded_fonts.pdf"), pagesize=(612, 792), invariant=1)
    samples = [
        ("Regular", "Café déjà vu — naïve façade"),
        ("Bold", "Ελληνικά: Καλημέρα κόσμε"),
        ("Italic", "Кириллица: Привет мир"),
        ("BoldItalic", "Latin Ελληνικά Кириллица"),
        ("Regular", "office affine efficient fi fl ffi"),
        ("Regular", "€ £ ¥ © ® — – … «texte»"),
    ]
    for index, (style, text) in enumerate(samples, 1):
        marker = f"embedded_fonts page {index} of 6"
        pdf.setFont("Regular", 20)
        pdf.drawString(54, 738, marker)
        pdf.setFont(style, 22)
        pdf.drawString(54, 580, text)
        pdf.setFont(style, 12)
        pdf.drawString(54, 530, text)
        fixture["pages"].append({"text": [marker, text], "regions": [
            {"name": "heading", "box": [50, 728, 510, 35]},
            {"name": "unicode-large", "box": [50, 570, 510, 38]},
            {"name": "unicode-small", "box": [50, 523, 510, 26]},
        ]})
        pdf.showPage()
    pdf.save()
    fixtures = [fixture]
    fixture = {"id": "acroform", "pages": []}
    expected_fields = {}
    pdf = canvas.Canvas(str(GENERATED / "acroform.pdf"), pagesize=(612, 792), invariant=1)
    for index in range(1, 4):
        marker = f"acroform page {index} of 3"
        value = f"SYNTHETIC FORM VALUE {index}"
        pdf.setFont("Helvetica", 20)
        pdf.drawString(54, 738, marker)
        pdf.setFont("Helvetica", 12)
        pdf.drawString(54, 645, "Text, checked box and selected option (read-only preview test)")
        pdf.acroForm.textfield(name=f"text{index}", value=value, x=54, y=580,
                               width=400, height=35, fontSize=16, forceBorder=True)
        pdf.acroForm.checkbox(name=f"check{index}", checked=True, x=54, y=520,
                              size=22, forceBorder=True)
        pdf.drawString(88, 525, "Checked synthetic option")
        pdf.acroForm.choice(name=f"choice{index}", value="Second option",
                            options=["First option", "Second option"], x=54, y=450,
                            width=300, height=32, fontSize=16, forceBorder=True)
        expected_fields.update({f"text{index}": value, f"check{index}": "/Yes",
                                f"choice{index}": "Second option"})
        fixture["pages"].append({"text": [marker], "regions": [
            {"name": "heading", "box": [50, 728, 510, 35]},
            {"name": "text-value", "box": [58, 584, 390, 26]},
            {"name": "checked-box", "box": [54, 520, 22, 22]},
            {"name": "choice-value", "box": [58, 454, 286, 24]},
        ]})
        pdf.showPage()
    pdf.save()
    actual_fields = PdfReader(GENERATED / "acroform.pdf").get_fields()
    assert {name: str(field.get("/V")) for name, field in actual_fields.items()} == expected_fields
    fixture["canonicalFields"] = expected_fields
    widgets = []
    for page in PdfReader(GENERATED / "acroform.pdf").pages:
        for reference in page["/Annots"]:
            widget = reference.get_object()
            name = str(widget["/T"])
            assert str(widget["/V"]) == expected_fields[name]
            assert widget["/AP"]["/N"]
            widgets.append(name)
    assert sorted(widgets) == sorted(expected_fields)
    fixture["widgetsWithMatchingValueAndAppearance"] = widgets
    fixtures.append(fixture)

    fixture = {"id": "rotated_cropboxes", "pages": []}
    buffer = io.BytesIO()
    pdf = canvas.Canvas(buffer, pagesize=(612, 792), invariant=1)
    for index in range(1, 5):
        marker = f"rotated_cropboxes page {index} of 4"
        pdf.setFont("Helvetica", 18)
        pdf.drawString(60, 690, marker)
        pdf.setFont("Helvetica", 14)
        pdf.drawString(60, 610, "INSIDE CROP - top left")
        pdf.drawString(280, 100, "INSIDE CROP - bottom right")
        pdf.setFillColorRGB(1, 0, 0)
        pdf.drawString(0, 760, "OUTSIDE CROP - MUST NOT BE VISIBLE")
        pdf.setFillColorRGB(0, 0, 0)
        pdf.rect(48, 68, 516, 650, stroke=1, fill=0)
        fixture["pages"].append({"text": [marker, "INSIDE CROP"],
            "cropBox": [36, 54, 576, 738], "rotation": (index-1)*90,
            "regions": [{"name": "heading", "box": [55, 680, 490, 35]},
                        {"name": "top-left", "box": [55, 602, 270, 30]},
                        {"name": "bottom-right", "box": [275, 92, 275, 30]}]})
        pdf.showPage()
    pdf.save()
    writer = PdfWriter()
    for index, page in enumerate(PdfReader(buffer).pages):
        page.cropbox = RectangleObject([36, 54, 576, 738])
        page.rotate(index*90)
        writer.add_page(page)
    writer.write(GENERATED / "rotated_cropboxes.pdf")
    fixtures.append(fixture)

    fixture = {"id": "annotations", "pages": []}
    pdf = canvas.Canvas(str(GENERATED / "annotations.pdf"), pagesize=(612, 792), invariant=1)
    font = pdfdoc.PDFDictionary({"Type": pdfdoc.PDFName("Font"), "Subtype": pdfdoc.PDFName("Type1"), "BaseFont": pdfdoc.PDFName("Helvetica")})
    for index in range(1, 4):
        marker = f"annotations page {index} of 3"
        pdf.setFont("Helvetica", 20)
        pdf.drawString(54, 738, marker)
        pdf.bookmarkPage(f"page{index}")
        # Explicit AP streams avoid comparing reader-specific appearance synthesis.
        content = [b"BT /F1 18 Tf 0 0 0 rg 10 18 Td (ANNOTATION TEXT) Tj ET",
                   b"0.2 0.6 0.2 rg 0 0 280 50 re f",
                   b"0 0 0 RG 8 w 8 8 264 34 re S"][index-1]
        stream = pdfdoc.PDFStream(pdfdoc.PDFDictionary({
            "Type": pdfdoc.PDFName("XObject"), "Subtype": pdfdoc.PDFName("Form"),
            "BBox": pdfdoc.PDFArray([0, 0, 280, 50]),
            "Resources": pdfdoc.PDFDictionary({"Font": pdfdoc.PDFDictionary({"F1": font})}),
        }), content=content)
        appearance = pdfdoc.PDFDictionary({"N": stream})
        rect = [54, 550, 334, 600]
        if index == 1:
            pdf.freeTextAnnotation("ANNOTATION TEXT", pdfdoc.PDFString("/F1 18 Tf 0 g"), Rect=rect, AP=appearance, F=4)
        elif index == 2:
            pdf.highlightAnnotation("Synthetic green highlight", Rect=rect, Color=[.2,.6,.2], AP=appearance, F=4)
        else:
            pdf.linkRect("Synthetic internal link", f"page{index}", Rect=rect, AP=appearance, F=4)
        fixture["pages"].append({"text": [marker], "regions": [
            {"name": "heading", "box": [50, 728, 510, 35]},
            {"name": "annotation-appearance", "box": rect[:2] + [280, 50]},
        ]})
        pdf.showPage()
    pdf.save()
    fixture["annotationTypes"] = [str(page["/Annots"][0].get_object()["/Subtype"])
                                  for page in PdfReader(GENERATED / "annotations.pdf").pages]
    assert fixture["annotationTypes"] == ["/FreeText", "/Highlight", "/Link"]
    for page in PdfReader(GENERATED / "annotations.pdf", strict=True).pages:
        assert page["/Annots"][0].get_object()["/AP"]["/N"].get_data()
    fixtures.append(fixture)

    fixture = {"id": "scan_100_pages", "pages": [], "rasterOnly": True}
    pdf = canvas.Canvas(str(GENERATED / "scan_100_pages.pdf"), pagesize=(612, 792), invariant=1)
    for index in range(1, 101):
        image = Image.new("RGB", (612, 792), (248, 246, 240))
        draw = ImageDraw.Draw(image)
        draw.text((54, 50), f"SYNTHETIC SCAN {index} OF 100", fill="black", font_size=25)
        for line in range(15):
            draw.text((54, 160 + line*27), f"Scanned page {index}: image-only sample line {line+1}", fill="black", font_size=16)
        draw.rectangle((54, 620, 330, 700), outline="black", width=4)
        draw.line((54, 700, 330, 620), fill=(20, 70, 100), width=5)
        pdf.drawImage(ImageReader(image), 0, 0, width=612, height=792)
        fixture["pages"].append({"text": [], "regions": [
            {"name": "scanned-heading", "box": [50, 702, 510, 50]},
            {"name": "scanned-body", "box": [50, 230, 510, 410]},
            {"name": "scanned-graphic", "box": [50, 86, 290, 92]},
        ]})
        pdf.showPage()
    pdf.save()
    assert all(not page.extract_text().strip() for page in PdfReader(GENERATED / "scan_100_pages.pdf").pages)
    fixtures.append(fixture)
    for item in fixtures:
        file = GENERATED / f"{item['id']}.pdf"
        item.update({"sha256": sha256(file), "bytes": file.stat().st_size,
                     "source": f"benchmarks/fixtures/generated/{file.name}"})
        text = command("pdftotext", "-enc", "UTF-8", str(file), "-")
        for page in item["pages"]:
            for marker in page["text"]:
                assert marker in text, (item["id"], marker, text)
        item["popplerFonts"] = command("pdffonts", str(file))
    report = {"generator": f"ReportLab {reportlab.Version}", "pypdf": pypdf.__version__,
              "pillow": PIL.__version__, "fonts": fonts,
              "fontSource": "Installed pdfjs-dist/standard_fonts; not downloaded or shipped anew",
              "fontLicenseSha256": sha256(license_file), "fixtures": fixtures}
    (output / "fixtures.json").write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"Generated and independently checked {len(fixtures)} fixtures, {sum(len(item['pages']) for item in fixtures)} pages.")


def compare(actual, reference, scale=1):
    error = sum(ImageStat.Stat(ImageChops.difference(actual, reference)).mean) / 3
    a = actual.convert("L").point(lambda value: 255 if value < 180 else 0)
    b = reference.convert("L").point(lambda value: 255 if value < 180 else 0)
    # Allow one pixel at 72 DPI for differing antialiasing, two at 144 DPI.
    tolerance = 2 * scale + 1
    count = lambda image: image.histogram()[255]
    a_count, b_count = count(a), count(b)
    precision = count(ImageChops.multiply(a, b.filter(ImageFilter.MaxFilter(tolerance)))) / max(a_count, 1)
    recall = count(ImageChops.multiply(b, a.filter(ImageFilter.MaxFilter(tolerance)))) / max(b_count, 1)
    return {"meanChannelError": error, "inkPrecision": precision, "inkRecall": recall,
            "referenceInkPixels": b_count, "passed": error < 20 and precision >= .90 and recall >= .90 and b_count > 5}


def verify(output):
    manifest = json.loads((output / "fixtures.json").read_text(encoding="utf-8"))
    runs = json.loads((output / "renders.json").read_text(encoding="utf-8"))
    references = output / "artifacts"
    references.mkdir(exist_ok=True)
    rows = []
    negative_controls = []
    for fixture in manifest["fixtures"]:
        assert sha256(ROOT / fixture["source"]) == fixture["sha256"], "Fixture bytes changed after generation"
        for index, page in enumerate(fixture["pages"], 1):
            for scale in [1, 2]:
                prefix = references / f"poppler-{fixture['id']}-{index}-{scale}"
                command("pdftoppm", "-cropbox", "-f", str(index), "-singlefile", "-r", str(72 * scale),
                        "-png", str(ROOT / fixture["source"]), str(prefix))
                reference = Image.open(prefix.with_suffix(".png")).convert("RGB")
                for run in runs["pages"]:
                    if (run["fixture"], run["page"], run["scale"]) != (fixture["id"], index, scale):
                        continue
                    actual = Image.open(output / run["image"]).convert("RGB")
                    assert actual.size == reference.size, run
                    for region in page["regions"]:
                        box = display_box(region["box"], page, scale)
                        ref_region = reference.crop(box)
                        result = compare(actual.crop(box), ref_region, scale)
                        rows.append({**{key: run[key] for key in ["browser", "engine", "fixture", "page", "scale"]},
                                     "region": region["name"], **result})
                        if run["browser"] == "chrome" and run["engine"] == "pdfium" and scale == 1:
                            erased = Image.new("RGB", ref_region.size, "white")
                            negative_controls.append(not compare(erased, ref_region)["passed"])
    region_count = sum(len(page["regions"]) for fixture in manifest["fixtures"] for page in fixture["pages"])
    assert len(rows) == region_count * 8 and len(negative_controls) == region_count and all(negative_controls)
    failures = [row for row in rows if not row["passed"]]
    version = subprocess.run(["pdftoppm", "-v"], check=True, capture_output=True)
    report = {"reference": (version.stdout + version.stderr).decode().strip(), "checks": len(rows),
              "failures": failures, "erasedRegionControlsRejected": len(negative_controls), "regions": rows}
    (output / "visual-correctness.json").write_text(json.dumps(report, indent=2) + "\n", newline="\n")
    print(f"Visual regions: {len(rows)}; failed: {len(failures)}; erased controls rejected: {len(negative_controls)}")
    assert not failures, "Independent visual fidelity gate failed; see visual-correctness.json"


def display_box(box, page, scale):
    left, bottom, right, top = page.get("cropBox", [0, 0, 612, 792])
    x, y, width, height = box
    points = []
    for a, b in [(x, y), (x+width, y), (x, y+height), (x+width, y+height)]:
        a, b = a-left, b-bottom
        rotation = page.get("rotation", 0)
        if rotation == 0:
            point = (a, top-bottom-b)
        elif rotation == 90:
            point = (b, a)
        elif rotation == 180:
            point = (right-left-a, b)
        else:
            assert rotation == 270
            point = (top-bottom-b, right-left-a)
        points.append(point)
    return tuple(round(value*scale) for value in (min(p[0] for p in points), min(p[1] for p in points),
                                                  max(p[0] for p in points), max(p[1] for p in points)))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("operation", choices=["generate", "verify"])
    parser.add_argument("output", type=Path)
    parser.add_argument("--fonts", type=Path)
    args = parser.parse_args()
    if args.operation == "generate":
        assert args.fonts, "--fonts must identify installed Liberation fonts"
        generate(args.fonts, args.output)
    else:
        verify(args.output)
