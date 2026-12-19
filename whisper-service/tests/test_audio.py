import asyncio
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from src.app.core import audio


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
