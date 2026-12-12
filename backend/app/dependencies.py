"""Shared FastAPI dependencies."""

from fastapi import Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.auth.jwt import ACCESS_TYPE, decode_token
from app.database import get_db
from app.exceptions import UnauthorizedError
from app.models.user import User

__all__ = ["get_db", "get_current_user"]

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)


async def get_current_user(
    token: str | None = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Resolve the authenticated, active user from the bearer access token.

    Raises UnauthorizedError (401) when the token is missing, invalid, expired,
    or the user does not exist or is inactive.
    """
    if not token:
        raise UnauthorizedError("Not authenticated")
    user_id = decode_token(token, ACCESS_TYPE)
    if user_id is None:
        raise UnauthorizedError("Invalid or expired token")
    user = db.get(User, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Invalid or expired token")
    return user
