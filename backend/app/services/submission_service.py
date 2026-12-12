"""Business logic for public questionnaire viewing and submission."""

import hashlib
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.exceptions import NotFoundError, ValidationAppError
from app.models.questionnaire import Questionnaire
from app.models.submission import Rating, Submission
from app.schemas.submission import SubmissionCreate

logger = logging.getLogger(__name__)


def hash_ip(ip: str) -> str:
    """sha256(salt + ip) hex digest; the raw IP is never stored."""
    return hashlib.sha256(f"{settings.IP_HASH_SALT}{ip}".encode()).hexdigest()


def get_active_questionnaire(db: Session, slug: str) -> Questionnaire:
    """Return an active questionnaire by slug or raise NotFoundError."""
    q = db.scalar(
        select(Questionnaire)
        .options(selectinload(Questionnaire.questions))
        .where(Questionnaire.slug == slug, Questionnaire.is_active.is_(True))
    )
    if q is None:
        raise NotFoundError("Questionnaire not found")
    return q


def create_submission(db: Session, slug: str, data: SubmissionCreate, ip: str) -> Submission:
    """Validate against the questionnaire and persist submission + ratings atomically."""
    questionnaire = get_active_questionnaire(db, slug)
    expected = {q.id for q in questionnaire.questions}
    given = {r.question_id for r in data.ratings}
    if given != expected:
        raise ValidationAppError("ratings must answer exactly the questions of this questionnaire")

    submission = Submission(
        questionnaire_id=questionnaire.id,
        city=data.city,
        gender=data.gender,
        review_text=data.review_text,
        ip_hash=hash_ip(ip),
        ratings=[Rating(question_id=r.question_id, value=r.value) for r in data.ratings],
    )
    try:
        db.add(submission)
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Failed to store submission for questionnaire %s", questionnaire.id)
        raise
    db.refresh(submission)
    logger.info("Submission %s stored for questionnaire %s", submission.id, questionnaire.id)
    return submission
