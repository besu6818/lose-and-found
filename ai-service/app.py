"""FastAPI entry point for the Lost & Found AI service.

Run it with:
    python -m uvicorn app:app --host 127.0.0.1 --port 8000

The Node backend calls /analyze, /describe and /similarity. /embed exposes CLIP
vectors when the optional embedding stack is installed. /health reports which
capabilities (OCR, embeddings) are active. When this service is offline the
backend reports an "AI unavailable" state instead of failing.
"""

from __future__ import annotations

import os
from typing import Any, Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from pydantic import BaseModel

import embeddings
import vision

app = FastAPI(title="Lost & Found AI Service", version="1.1.0")

try:
    MAX_UPLOAD_MB = max(1, int(os.environ.get("AI_SERVICE_MAX_UPLOAD_MB", "10")))
except ValueError:
    MAX_UPLOAD_MB = 10
MAX_BYTES = MAX_UPLOAD_MB * 1024 * 1024


async def _read_upload(upload: UploadFile) -> bytes:
    data = await upload.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty image upload")
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail=f"Image is larger than {MAX_UPLOAD_MB} MB")
    return data


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "engine": "heuristic-pillow",
        "version": "1.1.0",
        "capabilities": {
            "ocr": vision.ocr_available(),
            "embeddings": embeddings.status(),
        },
    }


@app.post("/analyze")
async def analyze(file: UploadFile = File(...)) -> dict[str, Any]:
    data = await _read_upload(file)
    try:
        return vision.analyze_image(data)
    except Exception as error:  # noqa: BLE001 - report unsupported formats clearly
        raise HTTPException(status_code=400, detail=f"Could not analyse the image: {error}") from error


class DescribeRequest(BaseModel):
    itemType: str = "LOST"
    itemName: str
    category: Optional[str] = None
    color: Optional[str] = None
    brand: Optional[str] = None
    location: Optional[str] = None
    eventDate: Optional[str] = None
    notes: Optional[str] = None


@app.post("/describe")
def describe(request: DescribeRequest) -> dict[str, str]:
    return {"description": vision.build_description(request.model_dump())}


@app.post("/similarity")
async def similarity(
    first: UploadFile = File(...), second: UploadFile = File(...)
) -> dict[str, Any]:
    data_a = await _read_upload(first)
    data_b = await _read_upload(second)
    try:
        base = vision.compare_images(data_a, data_b)
    except Exception as error:  # noqa: BLE001
        raise HTTPException(status_code=400, detail=f"Could not compare images: {error}") from error

    result: dict[str, Any] = {"engine": "heuristic-pillow", **base}
    embedding_a = embeddings.embed_image(data_a) if embeddings.is_available() else None
    embedding_b = embeddings.embed_image(data_b) if embedding_a is not None else None
    if embedding_a is not None and embedding_b is not None:
        clip_score = embeddings.cosine(embedding_a, embedding_b) * 100.0
        result.update(
            engine="clip+heuristic",
            embeddingScore=round(clip_score, 1),
            score=round(clip_score * 0.65 + base["score"] * 0.35, 1),
        )
    return result


@app.post("/embed")
async def embed(file: UploadFile = File(...)) -> dict[str, Any]:
    if not embeddings.is_available():
        detail = embeddings.status().get("error") or "Embeddings are not available"
        raise HTTPException(status_code=503, detail=detail)
    data = await _read_upload(file)
    vector = embeddings.embed_image(data)
    if vector is None:
        raise HTTPException(status_code=400, detail="Could not compute an embedding for this image")
    return {
        "engine": f"clip:{embeddings.DEFAULT_MODEL}/{embeddings.DEFAULT_PRETRAINED}",
        "dimension": len(vector),
        "vector": vector,
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.environ.get("AI_SERVICE_HOST", "127.0.0.1"),
        port=int(os.environ.get("AI_SERVICE_PORT", "8000")),
    )
