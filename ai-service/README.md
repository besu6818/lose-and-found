# AI service

Local FastAPI service for image analysis, similarity comparison and description drafts.

## Run

```
cd ai-service
python -m pip install -r requirements.txt
python -m uvicorn app:app --host 127.0.0.1 --port 8000
```

Health check: `GET http://127.0.0.1:8000/health`

Configuration is optional; see `.env.example`. `AI_SERVICE_HOST`, `AI_SERVICE_PORT` and
`AI_SERVICE_MAX_UPLOAD_MB` are read from the environment (defaults: `127.0.0.1`, `8000`, `10`).
Point the backend at the service with `AI_SERVICE_URL` in `backend/.env`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Service status and engine name |
| POST | `/analyze` | Multipart `file`: dominant colours, brightness, sharpness, dHash, HSV profile, tags, caption |
| POST | `/describe` | JSON item facts -> draft description text |
| POST | `/similarity` | Multipart `first`, `second`: 0-100 similarity (dHash + HSV histogram) |

## Engine

The service uses Pillow and NumPy only (`heuristic-pillow`): colour quantisation, Laplacian
sharpness, Sobel-style edge density, a 64-bit difference hash and an HSV histogram. No model
weights are downloaded. When the Node backend cannot reach this service, AI actions report an
unavailable state instead of failing the request.
