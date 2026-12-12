"""QR code generation."""

import io
import logging
from typing import Literal

import segno

from app.config import settings

logger = logging.getLogger(__name__)

QRFormat = Literal["png", "svg"]
MEDIA_TYPES: dict[str, str] = {"png": "image/png", "svg": "image/svg+xml"}


def survey_url(slug: str) -> str:
    """Public survey URL for a questionnaire slug."""
    return f"{settings.FRONTEND_URL.rstrip('/')}/s/{slug}"


def generate_qr(slug: str, fmt: QRFormat = "png") -> tuple[bytes, str]:
    """Render the survey URL as a QR code. Returns (bytes, media_type)."""
    qr = segno.make(survey_url(slug), error="q", micro=False)
    buffer = io.BytesIO()
    if fmt == "svg":
        qr.save(buffer, kind="svg", scale=10, border=4, xmldecl=False)
    else:
        qr.save(buffer, kind="png", scale=12, border=4)
    logger.info("Generated %s QR for slug %s", fmt, slug)
    return buffer.getvalue(), MEDIA_TYPES[fmt]
