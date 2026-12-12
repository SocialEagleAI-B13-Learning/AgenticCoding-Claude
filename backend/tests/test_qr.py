"""QR code endpoint tests."""

import io

import segno
from fastapi.testclient import TestClient

from app.config import settings
from app.services.qr_service import survey_url
from tests.conftest import API, CreateQ

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


def _expected(url: str, kind: str) -> bytes:
    """Independent render of the expected URL, using the same parameters as the app."""
    buf = io.BytesIO()
    qr = segno.make(url, error="q", micro=False)
    if kind == "svg":
        qr.save(buf, kind="svg", scale=10, border=4, xmldecl=False)
    else:
        qr.save(buf, kind="png", scale=12, border=4)
    return buf.getvalue()


def test_qr_png_default(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ
) -> None:
    q = create_questionnaire(headers_a)
    r = client.get(f"{API}/questionnaires/{q['id']}/qr", headers=headers_a)
    assert r.status_code == 200
    assert r.headers["content-type"] == "image/png"
    assert r.content.startswith(PNG_MAGIC)
    url = f"{settings.FRONTEND_URL.rstrip('/')}/s/{q['slug']}"
    assert survey_url(q["slug"]) == url
    # identical bytes to an independent render of the expected URL => it encodes that URL
    assert r.content == _expected(url, "png")
    assert r.content != _expected(url + "x", "png")


def test_qr_svg_encodes_expected_url(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ
) -> None:
    q = create_questionnaire(headers_a)
    r = client.get(f"{API}/questionnaires/{q['id']}/qr?format=svg", headers=headers_a)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("image/svg+xml")
    assert b"<svg" in r.content
    url = survey_url(q["slug"])
    assert r.content == _expected(url, "svg")
    assert r.content != _expected(url + "x", "svg")


def test_qr_invalid_format(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ
) -> None:
    q = create_questionnaire(headers_a)
    r = client.get(f"{API}/questionnaires/{q['id']}/qr?format=gif", headers=headers_a)
    assert r.status_code == 422


def test_qr_unknown_questionnaire(client: TestClient, headers_a: dict[str, str]) -> None:
    assert client.get(f"{API}/questionnaires/12345/qr", headers=headers_a).status_code == 404
