"""CSV export tests."""

import csv
import io
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.submission import Gender
from app.services.results_service import _safe
from tests.conftest import API, CreateQ, _d, seed_submission


def _export(
    client: TestClient, h: dict[str, str], q: dict[str, Any], **params: Any
) -> tuple[Any, list[list[str]]]:
    r = client.get(f"{API}/questionnaires/{q['id']}/submissions/export", headers=h, params=params)
    rows = list(csv.reader(io.StringIO(r.text))) if r.status_code == 200 else []
    return r, rows


def test_export_columns_and_rows(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    r, rows = _export(client, headers_a, seeded)
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    assert "attachment" in r.headers["content-disposition"]
    assert "Survey-submissions.csv" in r.headers["content-disposition"]
    assert rows[0] == [
        "submitted_at",
        "city",
        "gender",
        *[f"Question {i}?" for i in range(1, 6)],
        "average_rating",
        "review",
    ]
    assert len(rows) == 8  # header + 7
    newest = rows[1]  # Delhi, newest first
    assert newest[1:3] == ["Delhi", "other"]
    assert newest[3:8] == ["5", "4", "5", "4", "5"]
    assert newest[8] == "4.6"
    assert rows[-1][1:3] == ["Chennai", "female"] and rows[-1][8] == "5.0"


def test_export_respects_filters(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    _, rows = _export(client, headers_a, seeded, city="mumbai", gender="male")
    assert len(rows) == 3 and {r[1] for r in rows[1:]} == {"Mumbai"}
    _, rows = _export(client, headers_a, seeded, min_rating=4)
    assert len(rows) == 5
    _, rows = _export(client, headers_a, seeded, date_from="2024-01-13", date_to="2024-01-13")
    assert len(rows) == 3
    _, rows = _export(client, headers_a, seeded, city="nowhere")
    assert len(rows) == 1  # header only


def test_export_invalid_filter_422(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    r, _ = _export(client, headers_a, seeded, min_rating=5, max_rating=1)
    assert r.status_code == 422


def test_export_other_users_questionnaire_404(
    client: TestClient, headers_b: dict[str, str], seeded: dict[str, Any]
) -> None:
    r, _ = _export(client, headers_b, seeded)
    assert r.status_code == 404


@pytest.mark.parametrize("prefix", ["=", "+", "-", "@"])
def test_formula_injection_neutralised(
    client: TestClient,
    headers_a: dict[str, str],
    create_questionnaire: CreateQ,
    submit: Any,
    prefix: str,
) -> None:
    q = create_questionnaire(headers_a)
    payload = f'{prefix}HYPERLINK("http://evil","x")'
    assert submit(q, review=payload).status_code == 201
    assert submit(q, city=f"{prefix}cmd").status_code == 201
    _, rows = _export(client, headers_a, q)
    reviews = [r[-1] for r in rows[1:]]
    cities = [r[1] for r in rows[1:]]
    # the leading character of user text must be defused
    assert any(rv.startswith("'" + prefix) for rv in reviews)
    assert not any(rv[:1] in "=+-@" and rv for rv in reviews)
    assert any(c == f"'{prefix}cmd".title() or c.startswith("'" + prefix) for c in cities)
    assert not any(c[:1] in "=+-@" for c in cities)


def test_formula_injection_in_question_header(
    client: TestClient, headers_a: dict[str, str], db: Session
) -> None:
    body = {
        "title": "=Evil/Title",
        "questions": [
            {"text": "=SUM(1)"},
            {"text": "+a"},
            {"text": "-b"},
            {"text": "@c"},
            {"text": "ok"},
        ],
    }
    q = client.post(f"{API}/questionnaires", json=body, headers=headers_a).json()
    seed_submission(db, q, "X", Gender.male, [1, 2, 3, 4, 5], _d(1))
    r, rows = _export(client, headers_a, q)
    assert rows[0][3:8] == ["'=SUM(1)", "'+a", "'-b", "'@c", "ok"]
    # filename sanitised, no path/quote injection
    assert r.headers["content-disposition"] == 'attachment; filename="Evil_Title-submissions.csv"'


def test_safe_helper() -> None:
    assert _safe("=1+1") == "'=1+1"
    assert _safe("\tx") == "'\tx"
    assert _safe("\rx") == "'\rx"
    assert _safe("normal") == "normal"
    assert _safe("") == ""
    assert _safe(5) == 5


def test_export_large_chunked(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ, db: Session
) -> None:
    q = create_questionnaire(headers_a, "!!!")
    for i in range(520):  # > one 500-row chunk
        seed_submission(db, q, "City", Gender.female, [3, 3, 3, 3, 3], _d(1 + i % 28))
    r, rows = _export(client, headers_a, q)
    assert len(rows) == 521
    assert 'filename="questionnaire-submissions.csv"' in r.headers["content-disposition"]
