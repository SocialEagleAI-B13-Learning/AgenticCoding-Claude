"""Public survey endpoints: read + submit validation."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.config import settings
from app.models import Submission
from app.schemas.submission import normalize_city
from app.services.submission_service import hash_ip
from tests.conftest import API, CreateQ, submission_payload


def _url(q: dict[str, Any]) -> str:
    return f"{API}/public/questionnaires/{q['slug']}/submissions"


@pytest.fixture
def q(headers_a: dict[str, str], create_questionnaire: CreateQ) -> dict[str, Any]:
    return create_questionnaire(headers_a)


def _deactivate(client: TestClient, headers: dict[str, str], q: dict[str, Any]) -> None:
    url = f"{API}/questionnaires/{q['id']}/active"
    client.patch(url, json={"is_active": False}, headers=headers)


def test_get_public_questionnaire(client: TestClient, q: dict[str, Any]) -> None:
    r = client.get(f"{API}/public/questionnaires/{q['slug']}")
    assert r.status_code == 200
    body = r.json()
    assert len(body["questions"]) == 5
    assert "user_id" not in body and "id" not in body  # no owner info leaks


def test_get_public_unknown_and_inactive(
    client: TestClient, headers_a: dict[str, str], q: dict[str, Any]
) -> None:
    assert client.get(f"{API}/public/questionnaires/nope").status_code == 404
    _deactivate(client, headers_a, q)
    assert client.get(f"{API}/public/questionnaires/{q['slug']}").status_code == 404


def test_submit_success_no_auth(client: TestClient, q: dict[str, Any], db: Session) -> None:
    r = client.post(_url(q), json=submission_payload(q, [1, 2, 3, 4, 5], "mumbai", "male", "Nice"))
    assert r.status_code == 201
    sub = db.get(Submission, r.json()["id"])
    assert sub is not None
    assert sub.city == "Mumbai" and sub.review_text == "Nice"
    assert sub.ip_hash == hash_ip("testclient") and len(sub.ip_hash) == 64


@pytest.mark.parametrize("missing", ["city", "gender", "ratings"])
def test_missing_required_fields(client: TestClient, q: dict[str, Any], missing: str) -> None:
    body = submission_payload(q)
    del body[missing]
    assert client.post(_url(q), json=body).status_code == 422


@pytest.mark.parametrize("bad", ["", "   "])
def test_blank_city(client: TestClient, q: dict[str, Any], bad: str) -> None:
    assert client.post(_url(q), json=submission_payload(q, city=bad)).status_code == 422


def test_city_too_long_and_bad_gender(client: TestClient, q: dict[str, Any]) -> None:
    assert client.post(_url(q), json=submission_payload(q, city="x" * 81)).status_code == 422
    assert client.post(_url(q), json=submission_payload(q, gender="robot")).status_code == 422


@pytest.mark.parametrize("val", [0, 6, -1, 100])
def test_rating_out_of_range(client: TestClient, q: dict[str, Any], val: int) -> None:
    body = submission_payload(q)
    body["ratings"][2]["value"] = val
    assert client.post(_url(q), json=body).status_code == 422


def test_rating_non_integer(client: TestClient, q: dict[str, Any]) -> None:
    body = submission_payload(q)
    body["ratings"][0]["value"] = "five"
    assert client.post(_url(q), json=body).status_code == 422


def test_rating_for_foreign_question(
    client: TestClient,
    headers_b: dict[str, str],
    q: dict[str, Any],
    create_questionnaire: CreateQ,
) -> None:
    other = create_questionnaire(headers_b)
    body = submission_payload(q)
    body["ratings"][0]["question_id"] = other["questions"][0]["id"]
    assert client.post(_url(q), json=body).status_code == 422
    assert client.post(_url(q), json=submission_payload(other)).status_code == 422


def test_duplicate_question_ids(client: TestClient, q: dict[str, Any]) -> None:
    body = submission_payload(q)
    body["ratings"][1]["question_id"] = body["ratings"][0]["question_id"]
    assert client.post(_url(q), json=body).status_code == 422


@pytest.mark.parametrize("n", [0, 4, 6])
def test_wrong_number_of_ratings(client: TestClient, q: dict[str, Any], n: int) -> None:
    body = submission_payload(q)
    body["ratings"] = (body["ratings"] * 2)[:n]
    assert client.post(_url(q), json=body).status_code == 422


def test_inactive_questionnaire_404(
    client: TestClient, headers_a: dict[str, str], q: dict[str, Any]
) -> None:
    _deactivate(client, headers_a, q)
    assert client.post(_url(q), json=submission_payload(q)).status_code == 404


def test_unknown_slug_404(client: TestClient, q: dict[str, Any]) -> None:
    r = client.post(f"{API}/public/questionnaires/nope/submissions", json=submission_payload(q))
    assert r.status_code == 404


def test_review_length_boundary(client: TestClient, q: dict[str, Any]) -> None:
    assert client.post(_url(q), json=submission_payload(q, review="a" * 1000)).status_code == 201
    assert client.post(_url(q), json=submission_payload(q, review="a" * 1001)).status_code == 422


def test_review_stored_raw_and_blank_to_null(
    client: TestClient, q: dict[str, Any], db: Session
) -> None:
    # Review text is stored as typed; React escapes on render and the CSV is not HTML.
    text = 'I couldn\'t find <b>Tom</b> & "Jerry"'
    r = client.post(_url(q), json=submission_payload(q, review=text))
    assert r.status_code == 201
    sub = db.get(Submission, r.json()["id"])
    assert sub is not None
    assert sub.review_text == text
    r2 = client.post(_url(q), json=submission_payload(q, review="   "))
    sub2 = db.get(Submission, r2.json()["id"])
    assert sub2 is not None and sub2.review_text is None


def test_review_of_1000_special_chars_is_accepted(client: TestClient, q: dict[str, Any]) -> None:
    # Previously escape-after-validate expanded this past the DB CHECK and returned a 500.
    r = client.post(_url(q), json=submission_payload(q, review="<" * 1000))
    assert r.status_code == 201


def test_city_normalization_variants() -> None:
    assert normalize_city("  new   york ") == "New York"
    assert normalize_city("o'brien") == "O'Brien"
    assert normalize_city("john's") == "John's"
    assert normalize_city("Stratford-upon-Avon") == "Stratford-Upon-Avon"


def test_submit_rate_limited(client: TestClient, q: dict[str, Any]) -> None:
    codes = [client.post(_url(q), json=submission_payload(q)).status_code for _ in range(12)]
    assert codes[:10] == [201] * 10
    assert codes[10:] == [429, 429]


def test_client_ip_trust_proxy(
    client: TestClient, q: dict[str, Any], db: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    r = client.post(_url(q), json=submission_payload(q), headers={"X-Forwarded-For": "9.9.9.9"})
    sub = db.get(Submission, r.json()["id"])
    assert sub is not None and sub.ip_hash == hash_ip("testclient")
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)
    r = client.post(
        _url(q), json=submission_payload(q), headers={"X-Forwarded-For": "9.9.9.9, 1.1.1.1"}
    )
    db.expire_all()
    sub = db.get(Submission, r.json()["id"])
    # The LAST entry is the one appended by our trusted proxy; earlier ones are client-supplied.
    assert sub is not None and sub.ip_hash == hash_ip("1.1.1.1")


def test_rate_limit_buckets_per_forwarded_client(
    client: TestClient, q: dict[str, Any], monkeypatch: pytest.MonkeyPatch
) -> None:
    """Behind a proxy each real client gets its own bucket, not one shared by everyone."""
    monkeypatch.setattr(settings, "TRUST_PROXY_HEADERS", True)
    for _ in range(10):
        r = client.post(_url(q), json=submission_payload(q), headers={"X-Forwarded-For": "5.5.5.5"})
        assert r.status_code == 201
    blocked = client.post(
        _url(q), json=submission_payload(q), headers={"X-Forwarded-For": "5.5.5.5"}
    )
    assert blocked.status_code == 429
    other = client.post(_url(q), json=submission_payload(q), headers={"X-Forwarded-For": "6.6.6.6"})
    assert other.status_code == 201
    # A client-forged leading entry must not buy a fresh bucket.
    forged = client.post(
        _url(q), json=submission_payload(q), headers={"X-Forwarded-For": "7.7.7.7, 5.5.5.5"}
    )
    assert forged.status_code == 429


def test_rate_limit_error_uses_detail_shape(client: TestClient, q: dict[str, Any]) -> None:
    for _ in range(10):
        client.post(_url(q), json=submission_payload(q))
    r = client.post(_url(q), json=submission_payload(q))
    assert r.status_code == 429
    assert "detail" in r.json()
