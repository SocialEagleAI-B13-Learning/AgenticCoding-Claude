"""Public (no auth) survey endpoints."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.rate_limit import client_ip, limiter
from app.schemas.submission import PublicQuestionnaireRead, SubmissionCreate, SubmissionCreated
from app.services import submission_service

router = APIRouter()
DbSession = Annotated[Session, Depends(get_db)]


@router.get("/questionnaires/{slug}", response_model=PublicQuestionnaireRead)
async def get_public_questionnaire(slug: str, db: DbSession) -> PublicQuestionnaireRead:
    q = submission_service.get_active_questionnaire(db, slug)
    return PublicQuestionnaireRead.model_validate(q)


@router.post(
    "/questionnaires/{slug}/submissions",
    response_model=SubmissionCreated,
    status_code=status.HTTP_201_CREATED,
)
@limiter.limit("10/minute")
async def create_public_submission(
    request: Request,
    slug: str,
    payload: SubmissionCreate,
    db: DbSession,
) -> SubmissionCreated:
    submission = submission_service.create_submission(db, slug, payload, client_ip(request))
    return SubmissionCreated(id=submission.id)
