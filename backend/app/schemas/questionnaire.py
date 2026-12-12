"""Pydantic schemas for questionnaires."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

QUESTION_COUNT = 5


class QuestionInput(BaseModel):
    """A question in a create/update payload. Position is derived from order."""

    text: str = Field(min_length=1, max_length=500)
    position: int | None = Field(default=None, ge=1, le=QUESTION_COUNT)

    @field_validator("text")
    @classmethod
    def _strip_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Question text must not be blank")
        return value


class QuestionnaireCreate(BaseModel):
    """Payload for creating a questionnaire with exactly 5 questions."""

    title: str = Field(min_length=1, max_length=200)
    description: str | None = None
    questions: list[QuestionInput] = Field(min_length=QUESTION_COUNT, max_length=QUESTION_COUNT)

    @field_validator("title")
    @classmethod
    def _strip_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Title must not be blank")
        return value

    @field_validator("questions")
    @classmethod
    def _unique_positions(cls, value: list[QuestionInput]) -> list[QuestionInput]:
        positions = [q.position for q in value if q.position is not None]
        if len(positions) != len(set(positions)):
            raise ValueError("Question positions must be unique")
        return value


class QuestionnaireUpdate(QuestionnaireCreate):
    """Payload for updating a questionnaire (still exactly 5 questions)."""


class ActiveUpdate(BaseModel):
    """Payload for toggling a questionnaire's active state."""

    is_active: bool


class QuestionOut(BaseModel):
    """Question as returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    questionnaire_id: int
    text: str
    position: int


class QuestionnaireOut(BaseModel):
    """Questionnaire as returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    title: str
    description: str | None
    slug: str
    is_active: bool
    created_at: datetime
    updated_at: datetime
    questions: list[QuestionOut]
    submission_count: int = 0
