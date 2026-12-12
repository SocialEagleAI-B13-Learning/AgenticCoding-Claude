"""Shared fixtures: in-memory SQLite DB, TestClient, auth and data factories."""

import os

os.environ["DATABASE_URL"] = os.environ.get("TEST_DATABASE_URL", "sqlite://")
os.environ.setdefault("SECRET_KEY", "test-secret-key")
os.environ.setdefault("IP_HASH_SALT", "test-salt")
os.environ.setdefault("FRONTEND_URL", "http://localhost:5173")

from collections.abc import Callable, Iterator  # noqa: E402
from datetime import UTC, datetime  # noqa: E402
from typing import Any  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, event  # noqa: E402
from sqlalchemy.engine import Engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.database import get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.models import Base, Rating, Submission  # noqa: E402
from app.models.submission import Gender  # noqa: E402
from app.rate_limit import limiter  # noqa: E402

API = "/api/v1"
PASSWORD = "Sup3rSecret!"


def _make_engine() -> Engine:
    url = os.environ["DATABASE_URL"]
    if url.startswith("sqlite"):
        eng = create_engine(
            "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
        )

        @event.listens_for(eng, "connect")
        def _register(dbapi_conn: Any, _record: Any) -> None:
            dbapi_conn.create_function("char_length", 1, lambda s: None if s is None else len(s))
            # Enforce FKs like PostgreSQL does, so cascade/ordering bugs surface in tests.
            dbapi_conn.execute("PRAGMA foreign_keys=ON")

        return eng
    return create_engine(url)


test_engine = _make_engine()
TestSession = sessionmaker(bind=test_engine, autocommit=False, autoflush=False)


@pytest.fixture(autouse=True)
def _reset_limiter() -> Iterator[None]:
    limiter.reset()
    yield
    limiter.reset()


@pytest.fixture
def db() -> Iterator[Session]:
    Base.metadata.create_all(bind=test_engine)
    session = TestSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=test_engine)


@pytest.fixture
def client(db: Session) -> Iterator[TestClient]:
    def _override() -> Iterator[Session]:
        s = TestSession()
        try:
            yield s
        finally:
            s.close()

    app.dependency_overrides[get_db] = _override
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def register(client: TestClient, email: str, company: str = "Acme") -> dict[str, Any]:
    r = client.post(
        f"{API}/auth/register",
        json={"email": email, "password": PASSWORD, "full_name": "Tester", "company_name": company},
    )
    assert r.status_code == 201, r.text
    return r.json()


def login(client: TestClient, email: str) -> dict[str, str]:
    r = client.post(f"{API}/auth/login", json={"email": email, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return r.json()


def make_user(client: TestClient, email: str) -> dict[str, str]:
    register(client, email)
    return {"Authorization": f"Bearer {login(client, email)['access_token']}"}


@pytest.fixture
def headers_a(client: TestClient) -> dict[str, str]:
    return make_user(client, "a@example.com")


@pytest.fixture
def headers_b(client: TestClient) -> dict[str, str]:
    return make_user(client, "b@example.com")


def questionnaire_payload(title: str = "Survey") -> dict[str, Any]:
    return {
        "title": title,
        "description": "desc",
        "questions": [{"text": f"Question {i}?"} for i in range(1, 6)],
    }


CreateQ = Callable[..., dict[str, Any]]


@pytest.fixture
def create_questionnaire(client: TestClient) -> CreateQ:
    def _create(headers: dict[str, str], title: str = "Survey") -> dict[str, Any]:
        r = client.post(f"{API}/questionnaires", json=questionnaire_payload(title), headers=headers)
        assert r.status_code == 201, r.text
        return r.json()

    return _create


def submission_payload(
    questionnaire: dict[str, Any],
    values: list[int] | None = None,
    city: str = "Chennai",
    gender: str = "female",
    review: str | None = None,
) -> dict[str, Any]:
    values = values or [5, 5, 5, 5, 5]
    body: dict[str, Any] = {
        "city": city,
        "gender": gender,
        "ratings": [
            {"question_id": q["id"], "value": v}
            for q, v in zip(questionnaire["questions"], values, strict=True)
        ],
    }
    if review is not None:
        body["review_text"] = review
    return body


@pytest.fixture
def submit(client: TestClient) -> Callable[..., Any]:
    def _submit(questionnaire: dict[str, Any], **kw: Any) -> Any:
        return client.post(
            f"{API}/public/questionnaires/{questionnaire['slug']}/submissions",
            json=submission_payload(questionnaire, **kw),
        )

    return _submit


def seed_submission(
    s: Session,
    questionnaire: dict[str, Any],
    city: str,
    gender: Gender,
    values: list[int],
    when: datetime,
    review: str | None = None,
) -> None:
    sub = Submission(
        questionnaire_id=questionnaire["id"],
        city=city,
        gender=gender,
        review_text=review,
        submitted_at=when,
        ip_hash="x" * 64,
        ratings=[
            Rating(question_id=q["id"], value=v)
            for q, v in zip(questionnaire["questions"], values, strict=True)
        ],
    )
    s.add(sub)
    s.commit()


def _d(day: int, hour: int = 10, minute: int = 0) -> datetime:
    return datetime(2024, 1, day, hour, minute, tzinfo=UTC)


# Hand-computed dataset (see test_results.py for expectations).
SEED: list[tuple[str, Gender, list[int], datetime]] = [
    ("Chennai", Gender.female, [5, 5, 5, 5, 5], _d(10)),
    ("Chennai", Gender.female, [4, 4, 4, 4, 4], _d(11)),
    ("Chennai", Gender.male, [3, 3, 3, 3, 3], _d(12)),
    ("Mumbai", Gender.male, [2, 2, 2, 2, 2], _d(13, 12)),
    ("Mumbai", Gender.male, [1, 2, 3, 4, 5], _d(13, 23, 59)),
    ("Mumbai", Gender.female, [4, 4, 4, 4, 4], _d(14)),
    ("Delhi", Gender.other, [5, 4, 5, 4, 5], _d(15)),
]


@pytest.fixture
def seeded(
    headers_a: dict[str, str],
    create_questionnaire: CreateQ,
    db: Session,
) -> dict[str, Any]:
    q = create_questionnaire(headers_a)
    for city, gender, values, when in SEED:
        seed_submission(db, q, city, gender, values, when)
    return q
