import logging
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Annotated, Any, Protocol

from av.error import FFmpegError
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from starlette.concurrency import run_in_threadpool

from src.app.api.schemas import GradeRequest, GradeResponse, TranscribeResponse
from src.app.asr.transformers_asr import TransformersASR
from src.app.core.audio import InvalidAudioError, temporary_audio_file
from src.app.core.config import ALLOWED_EXT, LANGUAGE, MODEL_NAME, TEMP_DIR
from src.app.core.grading import DEFAULT_MATCH_THRESHOLD, compute_similarity

logger = logging.getLogger("qwen_asr")


class ASRBackend(Protocol):
    async def load(self) -> None: ...

    async def close(self) -> None: ...

    async def benchmark_parameters(self) -> dict[str, Any]: ...

    async def transcribe(
        self,
        audio_file: str,
        prompt: str = "",
        language: str = LANGUAGE,
    ) -> tuple[str, float]: ...


@dataclass
class ASRState:
    model: ASRBackend


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    TEMP_DIR.mkdir(parents=True, exist_ok=True)
    model: ASRBackend | None = None
    try:
        model = TransformersASR(MODEL_NAME)
        await model.load()
    except Exception:
        if model is not None:
            await model.close()
        logger.exception(
            "FATAL: Transformers backend failed to load model %s",
            MODEL_NAME,
        )
        raise
    app.state.asr = ASRState(model=model)
    yield
    await model.close()


app = FastAPI(title="Qwen3-ASR Service", lifespan=lifespan)


def get_asr_state(request: Request) -> ASRState:
    state: ASRState | None = getattr(request.app.state, "asr", None)
    if state is None:
        raise HTTPException(
            status_code=503,
            detail="Model is still loading, try again shortly",
        )
    return state


def validate_extension(filename: str | None) -> str:
    extension = Path(filename or "").suffix.lower()
    if extension not in ALLOWED_EXT:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file extension: {extension}",
        )
    return extension


@app.get("/health")
async def health(request: Request):
    state: ASRState | None = getattr(request.app.state, "asr", None)
    return {
        "status": "ok",
        "model_loaded": state is not None,
        "model_parameters": (
            await state.model.benchmark_parameters() if state is not None else None
        ),
    }


@app.post("/transcribe", response_model=TranscribeResponse)
async def transcribe_endpoint(
    request: Request,
    file: Annotated[UploadFile, File()],
    prompt: Annotated[str, Form()] = "",
):
    logger.debug("Transcribe prompt=%r", prompt)
    state = get_asr_state(request)
    extension = validate_extension(file.filename)

    try:
        contents = await file.read()
        logger.info(
            "Received upload: filename=%r ext=%s size=%d bytes",
            file.filename,
            extension,
            len(contents),
        )
        if not contents:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")

        async with temporary_audio_file(contents, extension) as path:
            text, duration = await state.model.transcribe(
                str(path),
                prompt=prompt,
                language=LANGUAGE,
            )
        return TranscribeResponse(text=text, duration_seconds=duration)

    except HTTPException:
        raise
    except (FFmpegError, EOFError) as error:
        logger.warning(
            "Rejected unreadable audio upload filename=%r: %s: %s",
            file.filename,
            type(error).__name__,
            error,
        )
        raise HTTPException(
            status_code=400,
            detail="Uploaded audio is invalid or incomplete.",
        ) from error
    except InvalidAudioError as error:
        logger.warning(
            "Rejected upload without decodable audio filename=%r: %s",
            file.filename,
            error,
        )
        raise HTTPException(status_code=400, detail=str(error)) from error
    except Exception as error:
        logger.exception("Unhandled exception in /transcribe for file=%r", file.filename)
        raise HTTPException(
            status_code=500,
            detail=f"Transcription failed: {type(error).__name__}: {error}",
        ) from error


@app.post("/grade", response_model=GradeResponse)
async def grade_endpoint(req: GradeRequest):
    if not req.expectedAnswer.strip():
        raise HTTPException(
            status_code=400,
            detail="expectedAnswer is required and cannot be empty.",
        )

    threshold = (
        DEFAULT_MATCH_THRESHOLD if req.matchThreshold is None else req.matchThreshold
    )
    try:
        result = await run_in_threadpool(
            compute_similarity,
            req.asrText,
            req.expectedAnswer,
            match_threshold=threshold,
        )
    except Exception as error:
        logger.exception(
            "Unhandled exception in /grade for asrText=%r expectedAnswer=%r",
            req.asrText,
            req.expectedAnswer,
        )
        raise HTTPException(
            status_code=500,
            detail=f"Grading failed: {type(error).__name__}: {error}",
        ) from error

    return GradeResponse(**result)
