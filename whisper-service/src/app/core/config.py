import os
from pathlib import Path

ALLOWED_EXT = frozenset({".wav", ".mp3", ".m4a", ".flac", ".ogg", ".aac", ".webm"})
TEMP_DIR = Path(os.environ.get("TEMP_DIR", "./temp/"))
MODEL_NAME = os.environ.get(
    "QWEN_MODEL_NAME",
    r"models\typhoon-asr-qwen-1.7b-ctx",
)
LANGUAGE = "Thai"
SAMPLE_RATE = 16_000
MAX_NEW_TOKENS = 440
MAX_BIAS_TERMS = 50
