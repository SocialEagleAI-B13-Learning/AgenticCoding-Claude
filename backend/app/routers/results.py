"""Results (analysis) endpoints, mounted under /questionnaires."""

import logging
import re
from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from pydantic import ValidationError
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.exceptions import ValidationAppError
from app.models import User
from app.models.submission import Gender
from app.schemas.results import (
    CrossResults,
    GroupStat,
    PaginatedSubmissions,
    ResultsFilters,
    ResultsSummary,
)
from app.services import results_service as svc

logger = logging.getLogger(__name__)
router = APIRouter()


def get_filters(
    city: str | None = Query(None, max_length=100),
    gender: Gender | None = None,
    min_rating: float | None = Query(None, ge=1, le=5),
    max_rating: float | None = Query(None, ge=1, le=5),
    date_from: date | None = None,
    date_to: date | None = None,
) -> ResultsFilters:
    """Build the shared filter object from query parameters."""
    try:
        return ResultsFilters(
            city=city,
            gender=gender,
            min_rating=min_rating,
            max_rating=max_rating,
            date_from=date_from,
            date_to=date_to,
        )
    except ValidationError as exc:
        raise ValidationAppError(exc.errors()[0]["msg"]) from exc


@router.get("/{questionnaire_id}/results", response_model=ResultsSummary)
async def get_results(
    questionnaire_id: int,
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> ResultsSummary:
    """Summary: totals, per-question averages, rating distribution."""
    svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    return svc.summary(db, questionnaire_id, filters)


@router.get("/{questionnaire_id}/results/by-city", response_model=list[GroupStat])
async def get_results_by_city(
    questionnaire_id: int,
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[GroupStat]:
    """Per-city stats, count desc; small groups merged into "Other"."""
    svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    return svc.by_city(db, questionnaire_id, filters)


@router.get("/{questionnaire_id}/results/by-gender", response_model=list[GroupStat])
async def get_results_by_gender(
    questionnaire_id: int,
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[GroupStat]:
    """Per-gender stats, count desc; small groups merged into "other_group"."""
    svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    return svc.by_gender(db, questionnaire_id, filters)


@router.get("/{questionnaire_id}/results/cross", response_model=CrossResults)
async def get_results_cross(
    questionnaire_id: int,
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> CrossResults:
    """City x Gender matrix of count and average rating."""
    svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    return svc.cross(db, questionnaire_id, filters)


@router.get("/{questionnaire_id}/submissions", response_model=PaginatedSubmissions)
async def get_submissions(
    questionnaire_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PaginatedSubmissions:
    """Paginated submissions, newest first."""
    svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    return svc.list_submissions(db, questionnaire_id, filters, page, page_size)


@router.get("/{questionnaire_id}/submissions/export")
async def export_submissions(
    questionnaire_id: int,
    filters: ResultsFilters = Depends(get_filters),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> StreamingResponse:
    """CSV export of the filtered submissions."""
    q = svc.get_owned_questionnaire(db, questionnaire_id, user.id)
    chunks = list(svc.export_csv(db, questionnaire_id, filters))
    safe = re.sub(r"[^A-Za-z0-9_-]+", "_", q.title).strip("_") or "questionnaire"
    return StreamingResponse(
        iter(chunks),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="{safe}-submissions.csv"'},
    )
