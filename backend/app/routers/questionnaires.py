"""Questionnaire and QR code endpoints (authenticated, owner-scoped)."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.dependencies import get_current_user, get_db
from app.models.user import User
from app.schemas.questionnaire import (
    ActiveUpdate,
    QuestionnaireCreate,
    QuestionnaireOut,
    QuestionnaireUpdate,
)
from app.services import questionnaire_service as service
from app.services.qr_service import generate_qr

router = APIRouter()

DbSession = Annotated[Session, Depends(get_db)]
CurrentUser = Annotated[User, Depends(get_current_user)]


@router.post("", response_model=QuestionnaireOut, status_code=status.HTTP_201_CREATED)
async def create_questionnaire(
    payload: QuestionnaireCreate,
    db: DbSession,
    user: CurrentUser,
) -> QuestionnaireOut:
    """Create a questionnaire with exactly 5 questions."""
    return service.create_questionnaire(db, user.id, payload)  # type: ignore[return-value]


@router.get("", response_model=list[QuestionnaireOut])
async def list_questionnaires(
    db: DbSession,
    user: CurrentUser,
) -> list[QuestionnaireOut]:
    """List the current user's questionnaires."""
    return service.list_questionnaires(db, user.id)  # type: ignore[return-value]


@router.get("/{questionnaire_id}", response_model=QuestionnaireOut)
async def get_questionnaire(
    questionnaire_id: int,
    db: DbSession,
    user: CurrentUser,
) -> QuestionnaireOut:
    """Get one questionnaire."""
    return service.get_questionnaire(db, user.id, questionnaire_id)  # type: ignore[return-value]


@router.put("/{questionnaire_id}", response_model=QuestionnaireOut)
async def update_questionnaire(
    questionnaire_id: int,
    payload: QuestionnaireUpdate,
    db: DbSession,
    user: CurrentUser,
) -> QuestionnaireOut:
    """Update title, description and question texts."""
    return service.update_questionnaire(db, user.id, questionnaire_id, payload)  # type: ignore[return-value]


@router.patch("/{questionnaire_id}/active", response_model=QuestionnaireOut)
async def set_questionnaire_active(
    questionnaire_id: int,
    payload: ActiveUpdate,
    db: DbSession,
    user: CurrentUser,
) -> QuestionnaireOut:
    """Toggle whether the questionnaire accepts submissions."""
    return service.set_active(db, user.id, questionnaire_id, payload.is_active)  # type: ignore[return-value]


@router.delete("/{questionnaire_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_questionnaire(
    questionnaire_id: int,
    db: DbSession,
    user: CurrentUser,
) -> Response:
    """Delete a questionnaire and its data."""
    service.delete_questionnaire(db, user.id, questionnaire_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{questionnaire_id}/qr")
async def get_questionnaire_qr(
    questionnaire_id: int,
    db: DbSession,
    user: CurrentUser,
    format: Literal["png", "svg"] = "png",
) -> Response:
    """Return a printable QR code image linking to the public survey."""
    item = service.get_questionnaire(db, user.id, questionnaire_id)
    content, media_type = generate_qr(item.slug, format)
    return Response(content=content, media_type=media_type)
