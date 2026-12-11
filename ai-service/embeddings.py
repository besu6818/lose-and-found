"""Optional CLIP embeddings for stronger image similarity.

Disabled by default: the service only uses it when both `open-clip-torch` and
`torch` are installed (about 400 MB of extra dependencies). On first use the
chosen checkpoint is downloaded from the model hub. Set AI_CLIP_MODEL and
AI_CLIP_PRETRAINED to override the defaults, or AI_DISABLE_CLIP=1 to force off.
"""

from __future__ import annotations

import io
import os
import threading
from typing import Any, Optional

import numpy as np
from PIL import Image, ImageOps

_lock = threading.Lock()
_model: Any = None
_preprocess: Any = None
_load_error: Optional[str] = None
_load_attempted = False

DEFAULT_MODEL = os.environ.get("AI_CLIP_MODEL", "ViT-B-32")
DEFAULT_PRETRAINED = os.environ.get("AI_CLIP_PRETRAINED", "laion2b_s34b_b79k")


def _ensure_model() -> bool:
    global _model, _preprocess, _load_error, _load_attempted
    if _load_attempted:
        return _model is not None
    with _lock:
        if _load_attempted:
            return _model is not None
        _load_attempted = True
        if os.environ.get("AI_DISABLE_CLIP") == "1":
            _load_error = "disabled via AI_DISABLE_CLIP"
            return False
        try:
            import open_clip  # type: ignore[import-not-found]
            import torch  # type: ignore[import-not-found]  # noqa: F401
        except ImportError:
            _load_error = "open-clip-torch/torch not installed"
            return False
        try:
            model, _, preprocess = open_clip.create_model_and_transforms(
                DEFAULT_MODEL, pretrained=DEFAULT_PRETRAINED
            )
            model.eval()
            _model = model
            _preprocess = preprocess
            return True
        except Exception as error:  # noqa: BLE001 - checkpoint download can fail offline
            _load_error = f"could not load CLIP model: {error}"
            return False


def is_available() -> bool:
    return _ensure_model()


def status() -> dict[str, Any]:
    available = _ensure_model()
    return {
        "available": available,
        "model": DEFAULT_MODEL,
        "pretrained": DEFAULT_PRETRAINED,
        "error": None if available else _load_error,
    }


def embed_image(data: bytes) -> Optional[list[float]]:
    if not _ensure_model():
        return None
    import torch

    image = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    tensor = _preprocess(image).unsqueeze(0)
    with torch.no_grad():
        features = _model.encode_image(tensor)
        features = features / features.norm(dim=-1, keepdim=True)
    return features[0].cpu().tolist()


def cosine(vector_a: list[float], vector_b: list[float]) -> float:
    a = np.asarray(vector_a, dtype=np.float32)
    b = np.asarray(vector_b, dtype=np.float32)
    denominator = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denominator == 0:
        return 0.0
    return max(0.0, min(1.0, float(np.dot(a, b) / denominator)))
