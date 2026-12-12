"""Questionnaire business logic."""

import logging
import secrets

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.exceptions import NotFoundError
from app.models.questionnaire import Question, Questionnaire
from app.models.submission import Submission
from app.schemas.questionnaire import QuestionInput, QuestionnaireCreate, QuestionnaireUpdate

logger = logging.getLogger(__name__)


def _ordered_texts(questions: list[QuestionInput]) -> list[str]:
    """Texts ordered by explicit position when given, else by list order."""
    if all(q.position is not None for q in questions):
        questions = sorted(questions, key=lambda q: q.position or 0)
    return [q.text for q in questions]


def _count_map(db: Session, ids: list[int]) -> dict[int, int]:
    if not ids:
        return {}
    rows = db.execute(
        select(Submission.questionnaire_id, func.count(Submission.id))
        .where(Submission.questionnaire_id.in_(ids))
        .group_by(Submission.questionnaire_id)
    ).all()
    return {qid: cnt for qid, cnt in rows}


def _with_count(db: Session, items: list[Questionnaire]) -> list[Questionnaire]:
    counts = _count_map(db, [q.id for q in items])
    for item in items:
        item.submission_count = counts.get(item.id, 0)  # type: ignore[attr-defined]
    return items


def create_questionnaire(db: Session, user_id: int, data: QuestionnaireCreate) -> Questionnaire:
    """Create a questionnaire with its 5 questions and a unique slug."""
    for _ in range(5):
        texts = _ordered_texts(data.questions)
        questionnaire = Questionnaire(
            user_id=user_id,
            title=data.title,
            description=data.description,
            slug=secrets.token_urlsafe(9),
            is_active=True,
            questions=[Question(text=t, position=i) for i, t in enumerate(texts, 1)],
        )
        db.add(questionnaire)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            logger.warning("Slug collision creating questionnaire; retrying")
            continue
        db.refresh(questionnaire)
        logger.info("Created questionnaire %s for user %s", questionnaire.id, user_id)
        return _with_count(db, [questionnaire])[0]
    raise RuntimeError("Could not generate a unique slug")


def list_questionnaires(db: Session, user_id: int) -> list[Questionnaire]:
    """All questionnaires of a user, newest first, with submission counts."""
    items = list(
        db.scalars(
            select(Questionnaire)
            .where(Questionnaire.user_id == user_id)
            .options(selectinload(Questionnaire.questions))
            .order_by(Questionnaire.created_at.desc(), Questionnaire.id.desc())
        ).all()
    )
    return _with_count(db, items)


def _get_owned(db: Session, user_id: int, questionnaire_id: int) -> Questionnaire:
    item = db.scalar(
        select(Questionnaire)
        .where(Questionnaire.id == questionnaire_id, Questionnaire.user_id == user_id)
        .options(selectinload(Questionnaire.questions))
    )
    if item is None:
        raise NotFoundError("Questionnaire not found")
    return item


def get_questionnaire(db: Session, user_id: int, questionnaire_id: int) -> Questionnaire:
    """Fetch one owned questionnaire (404 if missing or not owned)."""
    return _with_count(db, [_get_owned(db, user_id, questionnaire_id)])[0]


def update_questionnaire(
    db: Session, user_id: int, questionnaire_id: int, data: QuestionnaireUpdate
) -> Questionnaire:
    """Update title, description and question texts; positions stay 1-5."""
    item = _get_owned(db, user_id, questionnaire_id)
    item.title = data.title
    item.description = data.description
    by_position = {q.position: q for q in item.questions}
    for position, text in enumerate(_ordered_texts(data.questions), 1):
        by_position[position].text = text
    db.commit()
    db.refresh(item)
    logger.info("Updated questionnaire %s", item.id)
    return _with_count(db, [item])[0]


def set_active(db: Session, user_id: int, questionnaire_id: int, is_active: bool) -> Questionnaire:
    """Activate or deactivate a questionnaire."""
    item = _get_owned(db, user_id, questionnaire_id)
    item.is_active = is_active
    db.commit()
    db.refresh(item)
    return _with_count(db, [item])[0]


def delete_questionnaire(db: Session, user_id: int, questionnaire_id: int) -> None:
    """Delete an owned questionnaire (cascades to questions and submissions)."""
    item = _get_owned(db, user_id, questionnaire_id)
    db.delete(item)
    db.commit()
    logger.info("Deleted questionnaire %s", questionnaire_id)
