import logging
import re
from typing import Any

from pythainlp.tokenize import word_tokenize as th_word_tokenize
from pythainlp.util import normalize as th_normalize
from rapidfuzz import fuzz

DEFAULT_MATCH_THRESHOLD = 0.65

def tokenize_thai(text: str) -> list[str]:
    if not text or not text.strip():
        return []
    return th_word_tokenize(text, engine="newmm")


def normalize_text(text: str) -> str:
    text = th_normalize(text.strip().lower())
    text = re.sub(r"[^\u0E00-\u0E7Fa-zA-Z0-9\s]", "", text)
    return re.sub(r"\s+", " ", text).strip()


def tokenize_and_normalize(text: str) -> list[str]:
    return tokenize_thai(normalize_text(text))


def best_match_for_word(exp_word: str, asr_tokens: list[str]) -> dict[str, Any]:
    best_token = None
    best_score = 0.0
    for asr_word in asr_tokens:
        strict_score = fuzz.ratio(exp_word, asr_word) / 100.0
        partial_score = (
            fuzz.partial_ratio(exp_word, asr_word) / 100.0
            if len(asr_word) >= len(exp_word)
            else 0.0
        )
        score = max(strict_score, partial_score * 0.95)
        if score > best_score:
            best_score = score
            best_token = asr_word
    return {
        "expectedWord": exp_word,
        "matchedToken": best_token,
        "score": best_score,
    }


def compute_similarity(
    asr_text: str,
    expected_answer: str,
    match_threshold: float = DEFAULT_MATCH_THRESHOLD,
    log: logging.Logger | None = None,
) -> dict[str, Any]:
    asr_tokens = tokenize_and_normalize(asr_text)
    expected_tokens = tokenize_and_normalize(expected_answer)

    if not asr_tokens or not expected_tokens:
        if log is not None:
            log.debug(
                "compute_similarity: empty tokens (asr_tokens=%s, expected_tokens=%s) "
                "raw_asr_text=%r raw_expected_answer=%r",
                asr_tokens,
                expected_tokens,
                asr_text,
                expected_answer,
            )
        return {
            "isCorrect": False,
            "correctness": 0.0,
            "matchedWords": [],
            "missingWords": expected_tokens,
            "wordResults": [],
            "tokenizedAsr": asr_tokens,
            "expected": expected_answer,
        }

    matched_words = []
    missing_words = []
    word_results = []
    for expected_word in expected_tokens:
        match = best_match_for_word(expected_word, asr_tokens)
        is_match = match["score"] >= match_threshold
        word_results.append({**match, "isMatch": is_match})
        if is_match:
            matched_words.append(expected_word)
        else:
            missing_words.append(expected_word)

    correctness = sum(item["score"] for item in word_results) / len(expected_tokens)
    if missing_words:
        correctness = 0.0
    is_correct = correctness >= match_threshold

    if log is not None:
        log.debug(
            "compute_similarity: expected=%r asr=%r -> correctness=%.3f isCorrect=%s "
            "missingWords=%s",
            expected_answer,
            asr_text,
            correctness,
            is_correct,
            missing_words,
        )

    return {
        "isCorrect": is_correct,
        "correctness": correctness,
        "matchedWords": matched_words,
        "missingWords": missing_words,
        "wordResults": word_results,
        "tokenizedAsr": asr_tokens,
        "expected": expected_answer,
    }
