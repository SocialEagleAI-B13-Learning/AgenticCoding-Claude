"""Submission and Rating models."""

import enum
from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base

if TYPE_CHECKING:
    from app.models.questionnaire import Questionnaire


class Gender(enum.StrEnum):
    female = "female"
    male = "male"
    other = "other"
    prefer_not_to_say = "prefer_not_to_say"


class Submission(Base):
    __tablename__ = "submissions"
    __table_args__ = (
        Index("ix_submissions_questionnaire_city", "questionnaire_id", "city"),
        Index("ix_submissions_questionnaire_gender", "questionnaire_id", "gender"),
        Index("ix_submissions_questionnaire_submitted_at", "questionnaire_id", "submitted_at"),
        CheckConstraint("char_length(review_text) <= 1000", name="ck_submission_review_len"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    questionnaire_id: Mapped[int] = mapped_column(
        ForeignKey("questionnaires.id", ondelete="CASCADE"), nullable=False
    )
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    gender: Mapped[Gender] = mapped_column(Enum(Gender, name="gender"), nullable=False)
    review_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    ip_hash: Mapped[str] = mapped_column(String(64), nullable=False)

    questionnaire: Mapped["Questionnaire"] = relationship(back_populates="submissions")
    ratings: Mapped[list["Rating"]] = relationship(
        back_populates="submission", cascade="all, delete-orphan", passive_deletes=True
    )


class Rating(Base):
    __tablename__ = "ratings"
    __table_args__ = (
        UniqueConstraint("submission_id", "question_id", name="uq_rating_submission_question"),
        CheckConstraint("value BETWEEN 1 AND 5", name="ck_rating_value_range"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    submission_id: Mapped[int] = mapped_column(
        ForeignKey("submissions.id", ondelete="CASCADE"), nullable=False
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("questions.id", ondelete="CASCADE"), nullable=False, index=True
    )
    value: Mapped[int] = mapped_column(Integer, nullable=False)

    submission: Mapped[Submission] = relationship(back_populates="ratings")
