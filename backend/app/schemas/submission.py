"""Schemas for the public (unauthenticated) survey endpoints."""

import re

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.submission import Gender

QUESTION_COUNT = 5
_WS = re.compile(r"\s+")
_SEGMENT_SPLIT = re.compile(r"([-'’])")


def normalize_city(value: str) -> str:
    """Trim, collapse whitespace and title-case a city name."""
    collapsed = _WS.sub(" ", value).strip()
    words: list[str] = []
    for word in collapsed.split(" "):
        parts = _SEGMENT_SPLIT.split(word.lower())
        out: list[str] = []
        for i, part in enumerate(parts):
            prev = parts[i - 1] if i > 0 else ""
            # A single letter after an apostrophe (e.g. John's) stays lowercase.
            if prev in ("'", "’") and len(part) == 1:
                out.append(part)
            else:
                out.append(part.capitalize())
        words.append("".join(out))
    return " ".join(words)


class PublicQuestion(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str
    position: int


class PublicQuestionnaireRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    title: str
    description: str | None
    slug: str
    questions: list[PublicQuestion]


class RatingInput(BaseModel):
    question_id: int
    value: int = Field(ge=1, le=5)


class SubmissionCreate(BaseModel):
    city: str
    gender: Gender
    ratings: list[RatingInput] = Field(min_length=QUESTION_COUNT, max_length=QUESTION_COUNT)
    review_text: str | None = None

    @field_validator("city")
    @classmethod
    def _city(cls, v: str) -> str:
        normalized = normalize_city(v)
        if not 1 <= len(normalized) <= 80:
            raise ValueError("city must be 1-80 characters")
        return normalized

    @field_validator("review_text")
    @classmethod
    def _review(cls, v: str | None) -> str | None:
        if v is None:
            return None
        stripped = v.strip()
        if len(stripped) > 1000:
            raise ValueError("review_text must be at most 1000 characters")
        if not stripped:
            return None
        return stripped

    @field_validator("ratings")
    @classmethod
    def _unique(cls, v: list[RatingInput]) -> list[RatingInput]:
        if len({r.question_id for r in v}) != len(v):
            raise ValueError("duplicate question_id in ratings")
        return v


class SubmissionCreated(BaseModel):
    id: int
