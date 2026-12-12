"""Pydantic schemas for the results (analysis) module.

Field names mirror the frontend contract in ``frontend/src/types/index.ts``.
"""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.models.submission import Gender


class ResultsFilters(BaseModel):
    """Filters shared by every results endpoint."""

    city: str | None = None
    gender: Gender | None = None
    min_rating: float | None = Field(default=None, ge=1, le=5)
    max_rating: float | None = Field(default=None, ge=1, le=5)
    date_from: date | None = None
    date_to: date | None = None

    @model_validator(mode="after")
    def _check_ranges(self) -> "ResultsFilters":
        if (
            self.min_rating is not None
            and self.max_rating is not None
            and self.min_rating > self.max_rating
        ):
            raise ValueError("min_rating must be <= max_rating")
        if self.date_from and self.date_to and self.date_from > self.date_to:
            raise ValueError("date_from must be <= date_to")
        return self


class QuestionAverage(BaseModel):
    question_id: int
    text: str
    position: int
    average: float


class RatingDistributionBucket(BaseModel):
    rating: int
    count: int


class ResultsSummary(BaseModel):
    total_submissions: int
    overall_average: float | None
    question_averages: list[QuestionAverage]
    distribution: list[RatingDistributionBucket]


class GroupStat(BaseModel):
    group: str
    count: int
    overall_average: float | None
    question_averages: list[QuestionAverage]


class CrossCell(BaseModel):
    city: str
    gender: str
    count: int
    average: float | None


class CrossResults(BaseModel):
    cities: list[str]
    genders: list[str]
    cells: list[CrossCell]


class RatingOut(BaseModel):
    question_id: int
    value: int


class SubmissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    questionnaire_id: int
    city: str
    gender: Gender
    review_text: str | None
    submitted_at: datetime
    average_rating: float
    ratings: list[RatingOut]


class PaginatedSubmissions(BaseModel):
    items: list[SubmissionOut]
    total: int
    page: int
    page_size: int
