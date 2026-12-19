import asyncio
import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, Mock, patch

from fastapi import HTTPException

from app.api.application import ASRState, grade_endpoint, transcribe_endpoint
from src.app import main
from src.app.api.schemas import GradeRequest
from src.app.core import audio


class ApplicationTests(unittest.TestCase):
    def test_main_keeps_app_and_routes(self):
        routes = {getattr(route, "path", None) for route in main.app.routes}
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

    def test_transcribe_endpoint_rejects_eof_error_as_invalid_audio(self):
        async def run_test():
            model = Mock()
            model.transcribe = AsyncMock(side_effect=EOFError("end of file"))
            request = Mock(app=Mock(state=Mock(asr=ASRState(model))))
            upload = Mock(
                filename="bad.wav",
                read=AsyncMock(return_value=b"bad"),
            )

            with (
                tempfile.TemporaryDirectory() as directory,
                patch.object(audio, "TEMP_DIR", Path(directory)),
            ):
                with self.assertRaises(HTTPException) as raised:
                    await transcribe_endpoint(request, upload)

            self.assertEqual(raised.exception.status_code, 400)
            self.assertEqual(
                raised.exception.detail,
                "Uploaded audio is invalid or incomplete.",
            )

        asyncio.run(run_test())
