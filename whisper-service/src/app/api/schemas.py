from pydantic import BaseModel


class TranscribeResponse(BaseModel):
    text: str
    duration_seconds: float


class GradeRequest(BaseModel):
    asrText: str
    expectedAnswer: str
    matchThreshold: float | None = None


class WordResult(BaseModel):
    expectedWord: str
    matchedToken: str | None
    score: float
    isMatch: bool


class GradeResponse(BaseModel):
    isCorrect: bool
    correctness: float
    matchedWords: list[str]
    missingWords: list[str]
    wordResults: list[WordResult]
    tokenizedAsr: list[str]
    expected: str
