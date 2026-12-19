import unittest
from unittest.mock import MagicMock, patch

from src.app.asr.transformers_asr import TransformersASR


class TransformersClientTests(unittest.IsolatedAsyncioTestCase):
    def test_model_load_uses_explicit_single_device_map(self):
        model = MagicMock()
        model.eval.return_value = model
        with (
            patch("torch.cuda.is_available", return_value=False),
            patch(
                "transformers.AutoProcessor.from_pretrained",
                return_value=MagicMock(),
            ),
            patch(
                "transformers.AutoModelForMultimodalLM.from_pretrained",
                return_value=model,
            ) as from_pretrained,
        ):
            TransformersASR()._load_model()

        self.assertEqual(
            from_pretrained.call_args.kwargs["device_map"],
            {"": "cpu"},
        )

    async def test_transcription_uses_local_model_and_bias_prompt(self):
        class Tensor:
            def __init__(self, shape, floating=False):
                self.shape = shape
                self.floating = floating
                self.dtype = "float32"

            def __getitem__(self, _key):
                return self

            def is_floating_point(self):
                return self.floating

            def to(self, **kwargs):
                if "dtype" in kwargs:
                    self.dtype = kwargs["dtype"]
                return self

        class Inputs(dict):
            def to(self, device):
                self.device = device
                return self

        class Processor:
            def apply_chat_template(self, messages, **_kwargs):
                self.messages = messages
                return Inputs(
                    input_ids=Tensor((1, 2)),
                    input_features=Tensor((1, 128, 100), floating=True),
                )

            def decode(self, _output, **_kwargs):
                return [" transcript "]

        class Model:
            device = "cpu"
            dtype = "bfloat16"

            def generate(self, **kwargs):
                self.generation_kwargs = kwargs
                return Tensor((1, 3))

        client = TransformersASR()
        client.processor = Processor()
        client.model = Model()
        with patch(
            "src.app.asr.transformers_asr.decode_audio",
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
        self.assertEqual(
            client.model.generation_kwargs["input_features"].dtype,
            "bfloat16",
        )
        self.assertEqual(client.model.generation_kwargs["input_ids"].dtype, "float32")

    async def test_transcription_requires_loaded_model(self):
        with self.assertRaisesRegex(RuntimeError, "has not been loaded"):
            await TransformersASR().transcribe("sample.wav")
