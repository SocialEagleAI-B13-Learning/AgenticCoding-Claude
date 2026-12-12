"""Results correctness against a hand-computed dataset (see conftest.SEED).

#  city     gender  ratings        avg   date
1  Chennai  female  5 5 5 5 5      5.0   2024-01-10
2  Chennai  female  4 4 4 4 4      4.0   2024-01-11
3  Chennai  male    3 3 3 3 3      3.0   2024-01-12
4  Mumbai   male    2 2 2 2 2      2.0   2024-01-13 12:00
5  Mumbai   male    1 2 3 4 5      3.0   2024-01-13 23:59
6  Mumbai   female  4 4 4 4 4      4.0   2024-01-14
7  Delhi    other   5 4 5 4 5      4.6   2024-01-15
"""

from typing import Any

import pytest
from fastapi.testclient import TestClient

from tests.conftest import API, CreateQ


def _get(client: TestClient, h: dict[str, str], q: dict[str, Any], path: str, **params: Any) -> Any:
    return client.get(f"{API}/questionnaires/{q['id']}/{path}", headers=h, params=params)


def _by(groups: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    return {g["group"]: g for g in groups}


def test_summary_overall(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    r = _get(client, headers_a, seeded, "results")
    assert r.status_code == 200
    body = r.json()
    assert body["total_submissions"] == 7
    assert body["overall_average"] == 3.66  # 128 / 35
    avgs = [qa["average"] for qa in body["question_averages"]]
    assert avgs == [3.43, 3.43, 3.71, 3.71, 4.0]
    assert [qa["position"] for qa in body["question_averages"]] == [1, 2, 3, 4, 5]
    assert body["distribution"] == [
        {"rating": 1, "count": 1},
        {"rating": 2, "count": 6},
        {"rating": 3, "count": 6},
        {"rating": 4, "count": 13},
        {"rating": 5, "count": 9},
    ]


def test_summary_empty(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: CreateQ
) -> None:
    q = create_questionnaire(headers_a)
    body = _get(client, headers_a, q, "results").json()
    assert body["total_submissions"] == 0
    assert body["overall_average"] is None
    assert body["question_averages"] == []
    assert [d["count"] for d in body["distribution"]] == [0] * 5
    assert _get(client, headers_a, q, "results/by-city").json() == []
    assert _get(client, headers_a, q, "results/cross").json() == {
        "cities": [],
        "genders": [],
        "cells": [],
    }
    assert _get(client, headers_a, q, "submissions").json()["total"] == 0


def test_by_city_with_other_merge(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    groups = _get(client, headers_a, seeded, "results/by-city").json()
    assert [g["group"] for g in groups] == ["Chennai", "Mumbai", "Other"]
    g = _by(groups)
    assert g["Chennai"]["count"] == 3 and g["Chennai"]["overall_average"] == 4.0
    assert g["Mumbai"]["count"] == 3 and g["Mumbai"]["overall_average"] == 3.0
    assert g["Other"]["count"] == 1 and g["Other"]["overall_average"] == 4.6
    assert [qa["average"] for qa in g["Chennai"]["question_averages"]] == [4.0] * 5
    assert [qa["average"] for qa in g["Mumbai"]["question_averages"]] == [
        2.33,
        2.67,
        3.0,
        3.33,
        3.67,
    ]
    assert [qa["average"] for qa in g["Other"]["question_averages"]] == [5.0, 4.0, 5.0, 4.0, 5.0]


def test_by_gender_with_other_merge(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    groups = _get(client, headers_a, seeded, "results/by-gender").json()
    assert [g["group"] for g in groups] == ["female", "male", "other_group"]
    g = _by(groups)
    assert g["female"]["count"] == 3 and g["female"]["overall_average"] == 4.33
    assert g["male"]["count"] == 3 and g["male"]["overall_average"] == 2.67
    assert g["other_group"]["count"] == 1 and g["other_group"]["overall_average"] == 4.6
    assert [qa["average"] for qa in g["female"]["question_averages"]] == [4.33] * 5


def test_cross(client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]) -> None:
    body = _get(client, headers_a, seeded, "results/cross").json()
    assert body["cities"] == ["Chennai", "Mumbai", "Other"]
    assert body["genders"] == ["female", "male", "other_group"]
    cells = {(c["city"], c["gender"]): (c["count"], c["average"]) for c in body["cells"]}
    assert cells == {
        ("Chennai", "female"): (2, 4.5),
        ("Chennai", "male"): (1, 3.0),
        ("Mumbai", "male"): (2, 2.5),
        ("Mumbai", "female"): (1, 4.0),
        ("Other", "other_group"): (1, 4.6),
    }


@pytest.mark.parametrize(
    ("params", "count", "avg"),
    [
        ({"city": "chennai"}, 3, 4.0),
        ({"city": "  MUMBAI "}, 3, 3.0),
        ({"city": "nowhere"}, 0, None),
        ({"gender": "male"}, 3, 2.67),
        ({"gender": "other"}, 1, 4.6),
        ({"min_rating": 4}, 4, 4.4),  # subs 1,2,6,7 -> (5+4+4+4.6)/4 = 4.4 on avg of ratings
        ({"max_rating": 3}, 3, 2.67),  # subs 3,4,5 -> 3,2,3
        ({"min_rating": 3, "max_rating": 4}, 4, 3.5),  # subs 2,3,5,6 -> 4,3,3,4
        ({"min_rating": 5}, 1, 5.0),
        ({"date_from": "2024-01-13"}, 4, None),
        ({"date_to": "2024-01-11"}, 2, 4.5),
        ({"date_from": "2024-01-13", "date_to": "2024-01-13"}, 2, 2.5),  # inclusive both ends
        ({"date_from": "2024-01-10", "date_to": "2024-01-10"}, 1, 5.0),
        ({"date_from": "2024-01-15", "date_to": "2024-01-15"}, 1, 4.6),
        ({"date_from": "2024-02-01"}, 0, None),
    ],
)
def test_each_filter_individually(
    client: TestClient,
    headers_a: dict[str, str],
    seeded: dict[str, Any],
    params: dict[str, Any],
    count: int,
    avg: float | None,
) -> None:
    body = _get(client, headers_a, seeded, "results", **params).json()
    assert body["total_submissions"] == count
    if avg is not None:
        assert body["overall_average"] == avg
    if count == 0:
        assert body["overall_average"] is None
    sub = _get(client, headers_a, seeded, "submissions", **params).json()
    assert sub["total"] == count


def test_combined_filters(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    body = _get(
        client,
        headers_a,
        seeded,
        "results",
        city="mumbai",
        gender="male",
        min_rating=3,
        date_from="2024-01-13",
        date_to="2024-01-13",
    ).json()
    assert body["total_submissions"] == 1  # only #5 (avg 3.0); #4 avg 2.0 excluded
    assert body["overall_average"] == 3.0
    assert [qa["average"] for qa in body["question_averages"]] == [1.0, 2.0, 3.0, 4.0, 5.0]
    body = _get(
        client, headers_a, seeded, "results", city="chennai", gender="female", max_rating=4
    ).json()
    assert body["total_submissions"] == 1 and body["overall_average"] == 4.0


def test_filters_apply_to_groupings(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    # Filtering to Chennai leaves groups of 2 female + 1 male -> merged into "Other" gender
    groups = _get(client, headers_a, seeded, "results/by-gender", city="chennai").json()
    assert [(g["group"], g["count"]) for g in groups] == [("other_group", 3)]
    assert groups[0]["overall_average"] == 4.0
    cities = _get(client, headers_a, seeded, "results/by-city", gender="male").json()
    assert [(g["group"], g["count"]) for g in cities] == [("Other", 3)]
    cross = _get(client, headers_a, seeded, "results/cross", min_rating=4).json()
    assert sum(c["count"] for c in cross["cells"]) == 4


@pytest.mark.parametrize(
    "params",
    [
        {"min_rating": 0},
        {"min_rating": 6},
        {"max_rating": 0.5},
        {"min_rating": 4, "max_rating": 2},
        {"date_from": "2024-02-01", "date_to": "2024-01-01"},
        {"date_from": "not-a-date"},
        {"gender": "robot"},
    ],
)
def test_invalid_filters_422(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any], params: dict[str, Any]
) -> None:
    assert _get(client, headers_a, seeded, "results", **params).status_code == 422


def test_city_normalization_groups_variants(
    client: TestClient,
    headers_a: dict[str, str],
    create_questionnaire: CreateQ,
    submit: Any,
) -> None:
    q = create_questionnaire(headers_a)
    for city in ("chennai", " Chennai ", "CHENNAI"):
        assert submit(q, city=city).status_code == 201
    groups = _get(client, headers_a, q, "results/by-city").json()
    assert [(g["group"], g["count"]) for g in groups] == [("Chennai", 3)]
    subs = _get(client, headers_a, q, "submissions").json()["items"]
    assert {s["city"] for s in subs} == {"Chennai"}
    assert _get(client, headers_a, q, "results", city="cHeNnAi").json()["total_submissions"] == 3


def test_submissions_list_pagination(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    p1 = _get(client, headers_a, seeded, "submissions", page=1, page_size=3).json()
    assert p1["total"] == 7 and p1["page"] == 1 and p1["page_size"] == 3
    assert [s["city"] for s in p1["items"]] == ["Delhi", "Mumbai", "Mumbai"]  # newest first
    assert p1["items"][0]["average_rating"] == 4.6
    assert [r["value"] for r in p1["items"][0]["ratings"]] == [5, 4, 5, 4, 5]
    p3 = _get(client, headers_a, seeded, "submissions", page=3, page_size=3).json()
    assert len(p3["items"]) == 1 and p3["items"][0]["city"] == "Chennai"
    assert p3["items"][0]["average_rating"] == 5.0
    p4 = _get(client, headers_a, seeded, "submissions", page=4, page_size=3).json()
    assert p4["items"] == [] and p4["total"] == 7
    default = _get(client, headers_a, seeded, "submissions").json()
    assert default["page_size"] == 20 and len(default["items"]) == 7


@pytest.mark.parametrize(
    "params",
    [{"page_size": 101}, {"page_size": 0}, {"page": 0}, {"page": -1}, {"page_size": -5}],
)
def test_pagination_bounds_422(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any], params: dict[str, int]
) -> None:
    assert _get(client, headers_a, seeded, "submissions", **params).status_code == 422


def test_page_size_100_allowed(
    client: TestClient, headers_a: dict[str, str], seeded: dict[str, Any]
) -> None:
    assert _get(client, headers_a, seeded, "submissions", page_size=100).status_code == 200


def test_results_scoped_to_questionnaire(
    client: TestClient,
    headers_a: dict[str, str],
    seeded: dict[str, Any],
    create_questionnaire: CreateQ,
    submit: Any,
) -> None:
    other = create_questionnaire(headers_a, "Other survey")
    submit(other, values=[1, 1, 1, 1, 1])
    assert _get(client, headers_a, seeded, "results").json()["total_submissions"] == 7
    assert _get(client, headers_a, other, "results").json()["overall_average"] == 1.0


def test_city_display_keeps_apostrophe_and_hyphen_casing(
    client: TestClient, headers_a: dict[str, str], create_questionnaire: Any, submit: Any
) -> None:
    q = create_questionnaire(headers_a)
    for _ in range(3):
        assert submit(q, city="o'fallon").status_code == 201
    for _ in range(3):
        assert submit(q, city="winston-salem").status_code == 201
    r = client.get(f"{API}/questionnaires/{q['id']}/results/by-city", headers=headers_a)
    assert r.status_code == 200
    names = {g["group"] for g in r.json()}
    assert names == {"O'Fallon", "Winston-Salem"}
