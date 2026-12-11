"""Lightweight visual analysis for the Lost & Found system.

Uses Pillow + NumPy only, so the service stays small and runs on any machine.
No pre-trained model is bundled; the engine reports itself as "heuristic-pillow".
Analysis results: dominant colours, brightness, focus, edge density, orientation,
a perceptual difference hash (dHash) and an HSV histogram profile for similarity.
"""

from __future__ import annotations

import io
import re
from typing import Any, Optional

import numpy as np
from PIL import Image, ImageOps

MAX_SIDE = 1024
_OCR_STATE: Optional[bool] = None
_OCR_TEXT_ALLOWED = re.compile(r"[^0-9A-Za-z\u1200-\u137F\u0020\n\-/.,:()&']")
NEAREST_COLORS = [
    ("black", (18, 18, 18)),
    ("white", (245, 245, 245)),
    ("grey", (128, 128, 128)),
    ("red", (200, 40, 40)),
    ("orange", (240, 140, 40)),
    ("yellow", (230, 210, 60)),
    ("green", (60, 160, 80)),
    ("teal", (40, 150, 150)),
    ("blue", (50, 90, 190)),
    ("navy", (30, 45, 90)),
    ("purple", (120, 70, 170)),
    ("pink", (220, 120, 170)),
    ("brown", (120, 80, 50)),
    ("beige", (215, 200, 170)),
    ("silver", (190, 190, 200)),
    ("gold", (200, 170, 80)),
]


def _load(data: bytes) -> Image.Image:
    image = Image.open(io.BytesIO(data))
    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")
    if max(image.size) > MAX_SIDE:
        image.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    return image


def ocr_available() -> bool:
    """True when pytesseract and the Tesseract binary are both usable."""
    global _OCR_STATE
    if _OCR_STATE is None:
        try:
            import pytesseract

            pytesseract.get_tesseract_version()
            _OCR_STATE = True
        except Exception:  # noqa: BLE001 - ImportError or missing binary
            _OCR_STATE = False
    return _OCR_STATE


def _extract_text(image: Image.Image) -> str:
    """Best-effort OCR (brand names, serial labels on the item). Empty when unavailable."""
    if not ocr_available():
        return ""
    try:
        import pytesseract

        raw = pytesseract.image_to_string(image, config="--psm 6")
        cleaned = _OCR_TEXT_ALLOWED.sub(" ", raw)
        return " ".join(cleaned.split())[:500]
    except Exception:  # noqa: BLE001 - OCR must never break analysis
        return ""


def _nearest_color(r: int, g: int, b: int) -> str:
    best_name, best_distance = "unknown", float("inf")
    for name, (nr, ng, nb) in NEAREST_COLORS:
        distance = (r - nr) ** 2 + (g - ng) ** 2 + (b - nb) ** 2
        if distance < best_distance:
            best_name, best_distance = name, distance
    return best_name


def _dominant_colors(image: Image.Image) -> list[dict[str, Any]]:
    small = image.resize((64, 64), Image.LANCZOS)
    quantized = small.quantize(colors=8, method=Image.Quantize.MEDIANCUT)
    palette = quantized.getpalette() or []
    counts = np.bincount(np.asarray(quantized).flatten(), minlength=8)
    total = float(counts.sum()) or 1.0

    results: list[dict[str, Any]] = []
    for index, count in enumerate(counts):
        if count == 0:
            continue
        r, g, b = palette[index * 3 : index * 3 + 3]
        results.append(
            {
                "name": _nearest_color(r, g, b),
                "hex": f"#{r:02x}{g:02x}{b:02x}",
                "ratio": round(float(count) / total, 3),
            }
        )
    results.sort(key=lambda entry: entry["ratio"], reverse=True)
    return results[:5]


def _dhash(image: Image.Image, hash_size: int = 8) -> str:
    grey = image.convert("L").resize((hash_size + 1, hash_size), Image.LANCZOS)
    pixels = np.asarray(grey, dtype=np.int16)
    differences = pixels[:, 1:] > pixels[:, :-1]
    value = 0
    for bit in differences.flatten():
        value = (value << 1) | int(bit)
    return format(value, f"0{hash_size * hash_size // 4}x")


def _hsv_profile(image: Image.Image) -> list[float]:
    hsv = np.asarray(image.convert("HSV").resize((128, 128), Image.LANCZOS), dtype=np.float32)
    profile: list[float] = []
    for channel in range(3):
        histogram, _ = np.histogram(hsv[..., channel], bins=8, range=(0, 255))
        histogram = histogram.astype(np.float32)
        histogram /= histogram.sum() + 1e-6
        profile.extend(round(float(value), 4) for value in histogram)
    return profile


def _brightness_label(value: float) -> str:
    if value < 0.22:
        return "dark"
    if value < 0.4:
        return "dim"
    if value < 0.62:
        return "evenly lit"
    if value < 0.8:
        return "bright"
    return "very bright"


def analyze_image(data: bytes) -> dict[str, Any]:
    image = _load(data)
    width, height = image.size

    grey = np.asarray(image.convert("L").resize((160, 160), Image.LANCZOS), dtype=np.float32)
    brightness = float(grey.mean() / 255.0)

    laplacian = (
        -4 * grey[1:-1, 1:-1]
        + grey[:-2, 1:-1]
        + grey[2:, 1:-1]
        + grey[1:-1, :-2]
        + grey[1:-1, 2:]
    )
    sharpness = float(laplacian.var())

    sobel_x = np.abs(np.diff(grey, axis=1))
    sobel_y = np.abs(np.diff(grey, axis=0))
    edge_density = float((sobel_x.mean() + sobel_y.mean()) / 2.0 / 255.0)

    colors = _dominant_colors(image)
    orientation = "square"
    if width > height * 1.1:
        orientation = "landscape"
    elif height > width * 1.1:
        orientation = "portrait"

    tags: list[str] = []
    for entry in colors[:2]:
        if entry["name"] not in tags:
            tags.append(entry["name"])
    tags.append(_brightness_label(brightness))
    tags.append("in focus" if sharpness >= 40 else "slightly blurred")
    tags.append("detailed" if edge_density >= 0.08 else "plain background")

    caption = (
        f"A {_brightness_label(brightness)} {colors[0]['name'] if colors else 'coloured'} item "
        f"photographed in a {orientation} frame with "
        f"{'visible detail' if edge_density >= 0.08 else 'a plain background'}."
    )

    return {
        "engine": "heuristic-pillow",
        "width": width,
        "height": height,
        "orientation": orientation,
        "brightness": round(brightness, 3),
        "sharpness": round(sharpness, 2),
        "edgeDensity": round(edge_density, 4),
        "colors": colors,
        "tags": tags,
        "caption": caption,
        "text": _extract_text(image),
        "dhash": _dhash(image),
        "colorProfile": _hsv_profile(image),
    }


def _hash_similarity(hash_a: str, hash_b: str) -> float:
    distance = (int(hash_a, 16) ^ int(hash_b, 16)).bit_count()
    return 1.0 - (distance / 64.0)


def _cosine_similarity(profile_a: list[float], profile_b: list[float]) -> float:
    a = np.asarray(profile_a, dtype=np.float32)
    b = np.asarray(profile_b, dtype=np.float32)
    denominator = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denominator == 0:
        return 0.0
    return max(0.0, float(np.dot(a, b) / denominator))


def compare_images(data_a: bytes, data_b: bytes) -> dict[str, Any]:
    image_a = _load(data_a)
    image_b = _load(data_b)
    hash_score = _hash_similarity(_dhash(image_a), _dhash(image_b))
    color_score = _cosine_similarity(_hsv_profile(image_a), _hsv_profile(image_b))
    combined = (hash_score * 0.55 + color_score * 0.45) * 100.0
    return {
        "score": round(combined, 1),
        "hashScore": round(hash_score * 100.0, 1),
        "colorScore": round(color_score * 100.0, 1),
    }


def build_description(payload: dict[str, Any]) -> str:
    item_type = str(payload.get("itemType") or "LOST").upper()
    item_name = str(payload.get("itemName") or "item").strip()
    category = str(payload.get("category") or "").strip()
    color = str(payload.get("color") or "").strip()
    brand = str(payload.get("brand") or "").strip()
    location = str(payload.get("location") or "").strip()
    event_date = str(payload.get("eventDate") or "").strip()
    notes = str(payload.get("notes") or "").strip()

    lower_name = item_name.lower()
    if color and color.lower() in lower_name:
        color = ""
    if brand and brand.lower() in lower_name:
        brand = ""

    details = " ".join(part for part in [color, brand, item_name] if part)
    noun = f"{details} ({category})" if category else details

    if item_type == "FOUND":
        sentence = f"I found a {noun}"
    else:
        sentence = f"I lost my {noun}"

    if location:
        sentence += f" at {location}"
    if event_date:
        sentence += f" on {event_date}"
    sentence += "."

    if notes:
        sentence += f" {notes.strip().rstrip('.')}."
        sentence = sentence.replace("..", ".")

    return f"{sentence} If this looks like your item, please contact me through the Lost & Found system."
