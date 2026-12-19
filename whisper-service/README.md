# Qwen3-ASR Service

A FastAPI service for Thai speech transcription and answer grading. It loads
Qwen3-ASR directly with Transformers.

## Requirements

- Python 3.12 and `pip`
- A PyTorch build compatible with your hardware

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install .
```

If the default `torch` package does not match your CUDA setup, install the
appropriate PyTorch build for your hardware.

## Run Locally

From the `whisper-service` directory, start the API:

```powershell
.\.venv\Scripts\python.exe -m uvicorn src.app.main:app --host 127.0.0.1 --port 8000
```

The model loads in the API process during startup. Interactive API documentation
is available at <http://127.0.0.1:8000/docs>.

## Project Layout

- `app/api/` contains HTTP routes and request/response schemas.
- `app/asr/` contains the Transformers ASR implementation.
- `app/core/` contains audio, configuration, and grading utilities.
- `src/app/main.py` preserves the `src.app.main:app` Uvicorn entry point.
- `tests/` contains focused backend, audio, and API test modules.
- Model files remain in their existing directories at the project root.

Run the test suite from this directory with:

```powershell
.\.venv\Scripts\python.exe -m unittest discover -v
```

## Configuration

Set these environment variables before starting the service:

| Variable | Default | Purpose |
| --- | --- | --- |
| `QWEN_MODEL_NAME` | `typhoon-asr-qwen-1.7b-ctx` | Model identifier or local model path |
| `TEMP_DIR` | `./temp/` | Directory for temporary audio uploads |
| `LOG_LEVEL` | `INFO` | Python logging level |

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Returns service status, model load state, and model metadata |
| `POST` | `/transcribe` | Transcribes an audio upload; accepts multipart fields `file` and optional `prompt` |
| `POST` | `/grade` | Compares recognized Thai text with an expected answer |

`/transcribe` accepts `.wav`, `.mp3`, `.m4a`, `.flac`, `.ogg`, `.aac`, and `.webm` files. Its response contains `text` and `duration_seconds`.

Send `/grade` a JSON body with `asrText`, `expectedAnswer`, and optional `matchThreshold` (defaults to `0.65`):

```json
{
	"asrText": "ข้อความที่รู้จำได้",
	"expectedAnswer": "คำตอบที่คาดหวัง",
	"matchThreshold": 0.65
}
```

The response includes `isCorrect`, `correctness`, matched and missing words, and per-word match scores.

## Public Tunnel

To temporarily expose the local service through Cloudflare Tunnel, keep Uvicorn running and start this in another terminal:

```powershell
cloudflared tunnel --url http://localhost:8000
```

Treat the generated tunnel URL as public: anyone who has it can reach the service endpoints.