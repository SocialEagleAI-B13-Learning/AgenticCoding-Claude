"""Custom application exceptions mapped to HTTP responses in main.py."""


class AppError(Exception):
    """Base application error."""

    status_code: int = 400
    default_detail: str = "Application error"

    def __init__(self, detail: str | None = None) -> None:
        self.detail = detail or self.default_detail
        super().__init__(self.detail)


class NotFoundError(AppError):
    """Resource not found (also used when ownership check fails)."""

    status_code = 404
    default_detail = "Resource not found"


class ConflictError(AppError):
    """Conflicting state, e.g. duplicate email."""

    status_code = 409
    default_detail = "Resource conflict"


class UnauthorizedError(AppError):
    """Missing or invalid credentials."""

    status_code = 401
    default_detail = "Not authenticated"


class ValidationAppError(AppError):
    """Business-rule validation failure."""

    status_code = 422
    default_detail = "Validation error"
