"""FastAPI entry point for Qwen3-ASR transcription and Thai answer grading.

Run with:
    .\\.venv\\Scripts\\python.exe -m uvicorn src.app.main:app --host 127.0.0.1 --port 8000
"""

import logging
import os

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)

from src.app.api.application import app
#from src.app.api.schemas import (
#    GradeRequest,
#    GradeResponse,
#    TranscribeResponse,
#    WordResult,
#)
#from src.app.asr.transformers_asr import TransformersASR
#from src.app.core.audio import InvalidAudioError, decode_audio
#from src.app.core.grading import (
#    best_match_for_word,
#    compute_similarity,
#    normalize_text,
#    tokenize_and_normalize,
#    tokenize_thai,
#)
#
#__all__ = [
#    "GradeRequest",
#    "GradeResponse",
#    "InvalidAudioError",
#    "TranscribeResponse",
#    "TransformersASR",
#    "WordResult",
#    "app",
#    "best_match_for_word",
#    "compute_similarity",
#    "decode_audio",
#    "normalize_text",
#    "tokenize_and_normalize",
#    "tokenize_thai",
#]