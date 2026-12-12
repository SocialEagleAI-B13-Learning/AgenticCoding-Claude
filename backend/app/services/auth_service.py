"""Authentication business logic."""

import logging
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.jwt import (
    REFRESH_TYPE,
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    hash_token,
    verify_password,
)
from app.exceptions import ConflictError, UnauthorizedError
from app.models.user import RefreshToken, User
from app.schemas.auth import RegisterRequest, TokenResponse

logger = logging.getLogger(__name__)

_BAD_CREDENTIALS = "Incorrect email or password"
_BAD_REFRESH = "Invalid or expired refresh token"
# Valid bcrypt hash used to equalize timing when the email is unknown.
_DUMMY_HASH = hash_password("dummy-password-for-timing")


def register_user(db: Session, data: RegisterRequest) -> User:
    """Create a user; raises ConflictError if the email is taken."""
    email = data.email.lower()
    if db.scalar(select(User).where(User.email == email)) is not None:
        raise ConflictError("Email already registered")
    user = User(
        email=email,
        hashed_password=hash_password(data.password),
        full_name=data.full_name,
        company_name=data.company_name,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ConflictError("Email already registered") from None
    db.refresh(user)
    logger.info("Registered user id=%s", user.id)
    return user


def _issue_tokens(db: Session, user: User) -> TokenResponse:
    refresh, expires_at = create_refresh_token(user.id)
    db.add(RefreshToken(user_id=user.id, token=hash_token(refresh), expires_at=expires_at))
    db.commit()
    return TokenResponse(access_token=create_access_token(user.id), refresh_token=refresh)


def login(db: Session, email: str, password: str) -> TokenResponse:
    """Verify credentials and issue tokens; identical error for all failures."""
    user = db.scalar(select(User).where(User.email == email.lower()))
    hashed = user.hashed_password if user else _DUMMY_HASH
    valid = verify_password(password, hashed)
    if user is None or not valid or not user.is_active:
        raise UnauthorizedError(_BAD_CREDENTIALS)
    return _issue_tokens(db, user)


def _get_valid_refresh(db: Session, token: str) -> RefreshToken:
    if decode_token(token, REFRESH_TYPE) is None:
        raise UnauthorizedError(_BAD_REFRESH)
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token == hash_token(token)))
    if stored is None or stored.revoked:
        raise UnauthorizedError(_BAD_REFRESH)
    expires = stored.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=UTC)
    if expires <= datetime.now(UTC):
        raise UnauthorizedError(_BAD_REFRESH)
    return stored


def refresh_tokens(db: Session, token: str) -> TokenResponse:
    """Rotate a refresh token: revoke the old one and issue a new pair."""
    stored = _get_valid_refresh(db, token)
    user = db.get(User, stored.user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError(_BAD_REFRESH)
    stored.revoked = True
    db.flush()
    return _issue_tokens(db, user)


def logout(db: Session, token: str) -> None:
    """Revoke a refresh token; unknown tokens are ignored (idempotent)."""
    stored = db.scalar(select(RefreshToken).where(RefreshToken.token == hash_token(token)))
    if stored is not None and not stored.revoked:
        stored.revoked = True
        db.commit()
