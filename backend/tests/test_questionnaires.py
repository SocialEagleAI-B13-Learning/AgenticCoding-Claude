"""Questionnaire CRUD, validation and ownership isolation."""

from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Question, Rating, Submission
from tests.conftest import API, CreateQ, questionnaire_payload


def _post(client: TestClient, headers: dict[str, str], body: dict[str, Any]) -> int:
    return client.post(f"{API}/questionnaires", json=body, headers=headers).status_code


def test_create_and_get(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ
) -> None:
    q = create_questionnaire(headers_a, "My Survey")
    assert q["title"] == "My Survey" and q["is_active"] is True
    assert [x["position"] for x in q["questions"]] == [1, 2, 3, 4, 5]
    assert q["slug"] and q["submission_count"] == 0
    got = client.get(f"{API}/questionnaires/{q['id']}", headers=headers_a)
    assert got.status_code == 200 and got.json()["slug"] == q["slug"]


@pytest.mark.parametrize("n", [0, 4, 6])
def test_exactly_five_questions_create(
    client: TestClient, headers_a: dict[str, str], n: int
) -> None:
    body = questionnaire_payload()
    body["questions"] = [{"text": f"Q{i}"} for i in range(n)]
    assert _post(client, headers_a, body) == 422


@pytest.mark.parametrize("n", [4, 6])
def test_exactly_five_questions_update(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ, n: int
) -> None:
    q = create_questionnaire(headers_a)
    body = questionnaire_payload()
    body["questions"] = [{"text": f"Q{i}"} for i in range(n)]
    r = client.put(f"{API}/questionnaires/{q['id']}", json=body, headers=headers_a)
    assert r.status_code == 422


def test_create_validation_errors(client: TestClient, headers_a: dict[str, str]) -> None:
    assert _post(client, headers_a, questionnaire_payload("   ")) == 422
    blank_q = questionnaire_payload()
    blank_q["questions"][0]["text"] = "   "
    assert _post(client, headers_a, blank_q) == 422
    dup_pos = questionnaire_payload()
    for q in dup_pos["questions"]:
        q["position"] = 1
    assert _post(client, headers_a, dup_pos) == 422
    long_q = questionnaire_payload()
    long_q["questions"][0]["text"] = "x" * 501
    assert _post(client, headers_a, long_q) == 422


def test_explicit_positions_reorder(client: TestClient, headers_a: dict[str, str]) -> None:
    body = questionnaire_payload()
    for i, q in enumerate(body["questions"]):
        q["position"] = 5 - i  # reverse
    r = client.post(f"{API}/questionnaires", json=body, headers=headers_a)
    assert r.status_code == 201
    texts = [q["text"] for q in sorted(r.json()["questions"], key=lambda q: q["position"])]
    assert texts == [f"Question {i}?" for i in range(5, 0, -1)]


def test_slugs_unique(headers_a: dict[str, str], create_questionnaire: CreateQ) -> None:
    slugs = {create_questionnaire(headers_a)["slug"] for _ in range(5)}
    assert len(slugs) == 5


def test_list_only_own_with_counts(
    client: TestClient,
    headers_a: dict[str, str],
    headers_b: dict[str, str],
    create_questionnaire: CreateQ,
    submit: Any,
) -> None:
    qa = create_questionnaire(headers_a, "A")
    create_questionnaire(headers_b, "B")
    assert submit(qa).status_code == 201
    assert submit(qa).status_code == 201
    items = client.get(f"{API}/questionnaires", headers=headers_a).json()
    assert [i["title"] for i in items] == ["A"]
    assert items[0]["submission_count"] == 2
    items_b = client.get(f"{API}/questionnaires", headers=headers_b).json()
    assert [i["title"] for i in items_b] == ["B"]


def test_update_and_active_toggle(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ, submit: Any
) -> None:
    q = create_questionnaire(headers_a)
    body = questionnaire_payload("Renamed")
    body["questions"] = [{"text": f"New {i}"} for i in range(1, 6)]
    r = client.put(f"{API}/questionnaires/{q['id']}", json=body, headers=headers_a)
    assert r.status_code == 200
    out = r.json()
    assert out["title"] == "Renamed"
    assert [x["text"] for x in out["questions"]] == [f"New {i}" for i in range(1, 6)]
    assert [x["id"] for x in out["questions"]] == [x["id"] for x in q["questions"]]

    url = f"{API}/questionnaires/{q['id']}/active"
    r = client.patch(url, json={"is_active": False}, headers=headers_a)
    assert r.status_code == 200 and r.json()["is_active"] is False
    assert submit(q).status_code == 404
    client.patch(url, json={"is_active": True}, headers=headers_a)
    assert submit(q).status_code == 201


def test_delete_cascades(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ, submit: Any
) -> None:
    q = create_questionnaire(headers_a)
    submit(q)
    assert client.delete(f"{API}/questionnaires/{q['id']}", headers=headers_a).status_code == 204
    assert client.get(f"{API}/questionnaires/{q['id']}", headers=headers_a).status_code == 404
    assert submit(q).status_code == 404


def test_requires_auth(client: TestClient) -> None:
    for method, path in [
        ("get", "/questionnaires"),
        ("post", "/questionnaires"),
        ("get", "/questionnaires/1"),
        ("put", "/questionnaires/1"),
        ("patch", "/questionnaires/1/active"),
        ("delete", "/questionnaires/1"),
        ("get", "/questionnaires/1/qr"),
        ("get", "/questionnaires/1/results"),
        ("get", "/questionnaires/1/results/by-city"),
        ("get", "/questionnaires/1/results/by-gender"),
        ("get", "/questionnaires/1/results/cross"),
        ("get", "/questionnaires/1/submissions"),
        ("get", "/questionnaires/1/submissions/export"),
    ]:
        assert getattr(client, method)(f"{API}{path}").status_code == 401, (method, path)


def test_ownership_isolation_every_endpoint(
    client: TestClient,
    headers_a: dict[str, str],
    headers_b: dict[str, str],
    create_questionnaire: CreateQ,
    submit: Any,
) -> None:
    q = create_questionnaire(headers_a)
    submit(q)
    base = f"{API}/questionnaires/{q['id']}"
    body = questionnaire_payload("Hijack")
    calls = [
        client.get(base, headers=headers_b),
        client.put(base, json=body, headers=headers_b),
        client.patch(f"{base}/active", json={"is_active": False}, headers=headers_b),
        client.get(f"{base}/qr", headers=headers_b),
        client.get(f"{base}/qr?format=svg", headers=headers_b),
        client.get(f"{base}/results", headers=headers_b),
        client.get(f"{base}/results/by-city", headers=headers_b),
        client.get(f"{base}/results/by-gender", headers=headers_b),
        client.get(f"{base}/results/cross", headers=headers_b),
        client.get(f"{base}/submissions", headers=headers_b),
        client.get(f"{base}/submissions/export", headers=headers_b),
        client.delete(base, headers=headers_b),
    ]
    assert [c.status_code for c in calls] == [404] * len(calls)
    still = client.get(base, headers=headers_a).json()
    assert still["title"] == "Survey" and still["is_active"] is True
    # nonexistent id looks identical (no existence oracle)
    missing = client.get(f"{API}/questionnaires/99999", headers=headers_b)
    assert missing.json() == calls[0].json()


def test_delete_with_submissions_enforces_fk_cascade(
    client: TestClient,
    headers_a: dict[str, str],
    create_questionnaire: CreateQ,
    submit: Any,
    db: Session,
) -> None:
    """Regression: deleting a questionnaire that has submissions used to fail with an FK error."""
    q = create_questionnaire(headers_a)
    for _ in range(3):
        assert submit(q).status_code == 201
    assert db.query(Rating).count() == 15
    assert client.delete(f"{API}/questionnaires/{q['id']}", headers=headers_a).status_code == 204
    db.expire_all()
    assert db.query(Question).count() == 0
    assert db.query(Submission).count() == 0
    assert db.query(Rating).count() == 0
