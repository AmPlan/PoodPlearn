import asyncio
import tempfile
import unittest
from pathlib import Path
from typing import Any
from unittest.mock import patch

from app.api.application import grade_endpoint
from src.app import main
from src.app.api.schemas import GradeRequest
from src.app.asr.transformers_asr import TransformersASR
from src.app.core import audio


class TransformersClientTests(unittest.IsolatedAsyncioTestCase):
    async def test_transcription_uses_local_model_and_bias_prompt(self):
        class Tensor:
            def __init__(self, shape):
                self.shape = shape

            def __getitem__(self, _key):
                return self

        class Inputs(dict):
            def to(self, device):
                self.device = device
                return self

        class Processor:
            def apply_chat_template(self, messages, **_kwargs):
                self.messages = messages
                return Inputs(input_ids=Tensor((1, 2)))

            def decode(self, _output, **_kwargs):
                return [" transcript "]

        class Model:
            device = "cpu"

            def generate(self, **kwargs):
                self.generation_kwargs = kwargs
                return Tensor((1, 3))

        client = TransformersASR()
        client.processor = Processor()
        client.model = Model()
        with patch(
            "app.asr.transformers_asr.decode_audio",
            return_value=[0.1, 0.2],
        ):
            text, duration = await client.transcribe(
                "sample.wav",
                prompt="สวัสดี ชาวโลก",
            )

        self.assertEqual(text, "transcript")
        self.assertGreaterEqual(duration, 0)
        messages = client.processor.messages[0]
        self.assertEqual(messages[0]["content"][0]["text"], "สวัสดี ชาวโลก\nThai")
        self.assertEqual(messages[1]["content"][0]["audio"], [0.1, 0.2])
        self.assertEqual(client.model.generation_kwargs["max_new_tokens"], 440)

    async def test_transcription_requires_loaded_model(self):
        with self.assertRaisesRegex(RuntimeError, "has not been loaded"):
            await TransformersASR().transcribe("sample.wav")


class AudioTests(unittest.TestCase):
    def test_temporary_audio_file_is_removed(self):
        async def run_test():
            with (
                tempfile.TemporaryDirectory() as directory,
                patch.object(audio, "TEMP_DIR", Path(directory)),
            ):
                async with audio.temporary_audio_file(b"audio", ".wav") as path:
                    self.assertEqual(path.read_bytes(), b"audio")
                    self.assertTrue(path.exists())
                self.assertFalse(path.exists())

        asyncio.run(run_test())


class ApplicationTests(unittest.TestCase):
    def test_main_keeps_app_and_routes(self):
        routes: set[Any | None] = {getattr(route, "path", None) for route in main.app.routes}
        self.assertEqual(
            routes,
            {
                "/docs",
                "/docs/oauth2-redirect",
                "/grade",
                "/health",
                "/openapi.json",
                "/redoc",
                "/transcribe",
            },
        )

    def test_grade_endpoint_preserves_response_shape(self):
        response = asyncio.run(
            grade_endpoint(
                GradeRequest(
                    asrText="hello",
                    expectedAnswer="hello",
                    matchThreshold=0.65,
                )
            )
        )
        self.assertTrue(response.isCorrect)
        self.assertEqual(response.matchedWords, ["hello"])
        self.assertEqual(response.missingWords, [])
        self.assertEqual(response.tokenizedAsr, ["hello"])


if __name__ == "__main__":
    unittest.main()
