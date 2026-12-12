"""Authentication tests."""

from datetime import UTC, datetime, timedelta

import pytest
from fastapi.testclient import TestClient
from jose import jwt
from sqlalchemy.orm import Session

from app.auth.jwt import create_access_token, create_refresh_token
from app.config import settings
from app.models import User
from tests.conftest import API, PASSWORD, login, make_user, register


def _token(sub: str, typ: str, delta: timedelta) -> str:
    payload = {"sub": sub, "type": typ, "exp": datetime.now(UTC) + delta}
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


def _refresh(client: TestClient, token: str) -> int:
    return client.post(f"{API}/auth/refresh", json={"refresh_token": token}).status_code


def test_register_and_me(client: TestClient) -> None:
    user = register(client, "New@Example.com")
    assert user["email"] == "new@example.com"
    assert "hashed_password" not in user and "password" not in user
    h = make_user(client, "other@example.com")
    r = client.get(f"{API}/auth/me", headers=h)
    assert r.status_code == 200
    assert r.json()["email"] == "other@example.com"


def test_register_duplicate_409(client: TestClient) -> None:
    register(client, "dup@example.com")
    r = client.post(
        f"{API}/auth/register",
        json={
            "email": "DUP@example.com",
            "password": PASSWORD,
            "full_name": "x",
            "company_name": "y",
        },
    )
    assert r.status_code == 409


@pytest.mark.parametrize(
    "body",
    [
        {"email": "not-an-email", "password": PASSWORD, "full_name": "x", "company_name": "y"},
        {"email": "a@b.com", "password": "short", "full_name": "x", "company_name": "y"},
        {"email": "a@b.com", "password": PASSWORD, "full_name": "", "company_name": "y"},
    ],
)
def test_register_validation(client: TestClient, body: dict[str, str]) -> None:
    assert client.post(f"{API}/auth/register", json=body).status_code == 422


def test_password_is_hashed(client: TestClient, db: Session) -> None:
    register(client, "h@example.com")
    stored = db.query(User).one().hashed_password
    assert stored != PASSWORD and stored.startswith("$2")


def test_login_success_and_bad_credentials_identical(client: TestClient) -> None:
    register(client, "u@example.com")
    tokens = login(client, "u@example.com")
    assert tokens["token_type"] == "bearer"
    wrong_pw = client.post(f"{API}/auth/login", json={"email": "u@example.com", "password": "nope"})
    unknown = client.post(
        f"{API}/auth/login", json={"email": "ghost@example.com", "password": "nope"}
    )
    assert wrong_pw.status_code == unknown.status_code == 401
    assert wrong_pw.json() == unknown.json()


def test_login_inactive_user(client: TestClient, db: Session) -> None:
    register(client, "i@example.com")
    db.query(User).update({"is_active": False})
    db.commit()
    r = client.post(f"{API}/auth/login", json={"email": "i@example.com", "password": PASSWORD})
    assert r.status_code == 401


def test_refresh_rotation_old_token_rejected(client: TestClient) -> None:
    register(client, "r@example.com")
    t1 = login(client, "r@example.com")
    r = client.post(f"{API}/auth/refresh", json={"refresh_token": t1["refresh_token"]})
    assert r.status_code == 200
    t2 = r.json()
    assert t2["refresh_token"] != t1["refresh_token"]
    me = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {t2['access_token']}"})
    assert me.status_code == 200
    assert _refresh(client, t1["refresh_token"]) == 401
    assert _refresh(client, t2["refresh_token"]) == 200


def test_logout_revokes_refresh(client: TestClient) -> None:
    register(client, "l@example.com")
    t = login(client, "l@example.com")
    body = {"refresh_token": t["refresh_token"]}
    assert client.post(f"{API}/auth/logout", json=body).status_code == 204
    assert _refresh(client, t["refresh_token"]) == 401
    # idempotent + unknown token tolerated
    assert client.post(f"{API}/auth/logout", json=body).status_code == 204
    assert client.post(f"{API}/auth/logout", json={"refresh_token": "garbage"}).status_code == 204


def test_refresh_garbage_and_expired(client: TestClient) -> None:
    user = register(client, "e@example.com")
    assert _refresh(client, "garbage") == 401
    assert _refresh(client, _token(str(user["id"]), "refresh", timedelta(seconds=-10))) == 401
    unknown = create_refresh_token(user["id"])[0]  # valid JWT but never stored
    assert _refresh(client, unknown) == 401


def test_refresh_rejects_access_token(client: TestClient) -> None:
    user = register(client, "w@example.com")
    assert _refresh(client, create_access_token(user["id"])) == 401


def test_refresh_inactive_user(client: TestClient, db: Session) -> None:
    register(client, "ri@example.com")
    t = login(client, "ri@example.com")
    db.query(User).update({"is_active": False})
    db.commit()
    assert _refresh(client, t["refresh_token"]) == 401


def test_access_token_validation(client: TestClient) -> None:
    user = register(client, "t@example.com")
    uid = str(user["id"])
    assert client.get(f"{API}/auth/me").status_code == 401
    cases = {
        "expired": _token(uid, "access", timedelta(seconds=-10)),
        "wrong_type": create_refresh_token(user["id"])[0],
        "garbage": "not.a.jwt",
        "bad_sub": _token("abc", "access", timedelta(minutes=5)),
        "unknown_user": _token("99999", "access", timedelta(minutes=5)),
        "wrong_secret": jwt.encode(
            {"sub": uid, "type": "access", "exp": datetime.now(UTC) + timedelta(minutes=5)},
            "other-secret",
            algorithm="HS256",
        ),
    }
    for name, tok in cases.items():
        r = client.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 401, name


def test_inactive_user_token_rejected(client: TestClient, db: Session) -> None:
    h = make_user(client, "x@example.com")
    db.query(User).update({"is_active": False})
    db.commit()
    assert client.get(f"{API}/auth/me", headers=h).status_code == 401


def test_register_rate_limited(client: TestClient) -> None:
    codes = [
        client.post(
            f"{API}/auth/register",
            json={
                "email": f"rl{i}@example.com",
                "password": PASSWORD,
                "full_name": "x",
                "company_name": "y",
            },
        ).status_code
        for i in range(7)
    ]
    assert codes[:5] == [201] * 5
    assert 429 in codes[5:]


def test_health(client: TestClient) -> None:
    assert client.get("/health").json() == {"status": "healthy"}
