import time
from typing import Any

from starlette.concurrency import run_in_threadpool

from src.app.core.audio import decode_audio
from src.app.core.config import (
    LANGUAGE,
    MAX_BIAS_TERMS,
    MAX_NEW_TOKENS,
    MODEL_NAME,
    SAMPLE_RATE,
)
from src.app.core.grading import tokenize_thai


def sanitize_prompt(prompt: str) -> str:
    return "" if "_" in prompt else prompt


def build_vocabulary_prompt(prompt: str) -> str:
    terms = list(
        dict.fromkeys(term for term in tokenize_thai(prompt) if term.strip())
    )[:MAX_BIAS_TERMS]
    return " ".join(terms)


class TransformersASR:
    def __init__(self, model_name: str = MODEL_NAME) -> None:
        self.model_name = model_name
        self.processor: Any = None
        self.model: Any = None

    async def load(self) -> None:
        self.processor, self.model = await run_in_threadpool(self._load_model)

    def _load_model(self) -> tuple[Any, Any]:
        try:
            import torch
            from transformers import AutoModelForMultimodalLM, AutoProcessor
        except ImportError as error:
            raise RuntimeError(
                "The Transformers backend requires its dependencies. "
                "Install them with: pip install ."
            ) from error

        processor = AutoProcessor.from_pretrained(self.model_name)
        device = "cuda:0" if torch.cuda.is_available() else "cpu"
        model = AutoModelForMultimodalLM.from_pretrained(
            self.model_name,
            dtype=torch.bfloat16,
            device_map={"": device},
        ).eval()
        return processor, model

    async def close(self) -> None:
        self.model = None
        self.processor = None

    async def benchmark_parameters(self) -> dict[str, Any]:
        return {
            "backend": "transformers",
            "model_name": self.model_name,
            "available_models": [self.model_name],
            "language": LANGUAGE,
            "prompt_supported": True,
            "prompt_max_terms": MAX_BIAS_TERMS,
            "max_completion_tokens": MAX_NEW_TOKENS,
        }

    async def transcribe(
        self,
        audio_file: str,
        prompt: str = "",
        language: str = LANGUAGE,
    ) -> tuple[str, float]:
        if self.processor is None or self.model is None:
            raise RuntimeError("Transformers model has not been loaded.")

        started = time.perf_counter()
        text = await run_in_threadpool(
            self._transcribe,
            audio_file,
            sanitize_prompt(prompt),
            language,
        )
        return text, time.perf_counter() - started

    def _transcribe(self, audio_file: str, prompt: str, language: str) -> str:
        audio = decode_audio(audio_file, SAMPLE_RATE)
        vocabulary = build_vocabulary_prompt(prompt)
        system_text = f"{vocabulary}\n{language}" if vocabulary else language
        messages = [
            {
                "role": "system",
                "content": [{"type": "text", "text": system_text}],
            },
            {
                "role": "user",
                "content": [{"type": "audio", "audio": audio}],
            },
        ]
        inputs = self.processor.apply_chat_template(
            [messages],
            tokenize=True,
            add_generation_prompt=True,
            return_dict=True,
            return_tensors="pt",
        ).to(self.model.device)
        for key, value in inputs.items():
            if value.is_floating_point():
                inputs[key] = value.to(dtype=self.model.dtype)
        output = self.model.generate(**inputs, max_new_tokens=MAX_NEW_TOKENS)
        output = output[:, inputs["input_ids"].shape[1] :]
        decoded = self.processor.decode(output, return_format="transcription_only")
        return decoded[0].strip()
