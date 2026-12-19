import logging
import uuid
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

import av
import numpy as np
from av.audio.frame import AudioFrame
from av.stream import Stream
from starlette.concurrency import run_in_threadpool

from src.app.core.config import TEMP_DIR

logger = logging.getLogger("qwen_asr")


class InvalidAudioError(Exception):
    """Raised when an audio file has no decodable audio samples."""


def decode_audio(audio_file: str, sampling_rate: int) -> np.ndarray:
    """Decode any PyAV-readable file into a mono float32 waveform."""
    with av.open(audio_file) as container:
        audio_stream: Stream | None = next(
            (stream for stream in container.streams if stream.type == "audio"),
            None,
        )
        if audio_stream is None:
            raise InvalidAudioError("Uploaded file contains no audio stream.")

        resampler = av.AudioResampler(format="fltp", layout="mono", rate=sampling_rate)
        frames: list[AudioFrame] = []
        for frame in container.decode(audio_stream):
            if isinstance(frame, AudioFrame):
                frames.extend(resampler.resample(frame))
        frames.extend(resampler.resample(None))

    if not frames:
        raise InvalidAudioError("Uploaded file contains no decodable audio.")

    return np.concatenate([frame.to_ndarray().reshape(-1) for frame in frames])


def write_audio_file(sound_path: str, contents: bytes) -> None:
    with open(sound_path, "wb") as audio_file:
        audio_file.write(contents)


@asynccontextmanager
async def temporary_audio_file(contents: bytes, extension: str) -> AsyncGenerator[Path, None]:
    TEMP_DIR.mkdir(parents=True, exist_ok=True)
    path = TEMP_DIR / f"upload_{uuid.uuid4().hex}{extension}"
    try:
        await run_in_threadpool(write_audio_file, str(path), contents)
        yield path
    finally:
        try:
            await run_in_threadpool(path.unlink, missing_ok=True)
        except OSError as error:
            logger.warning("Failed to remove temp file %s: %s", path, error)
