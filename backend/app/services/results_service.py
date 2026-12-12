"""Aggregation queries for the results (analysis) module.

All aggregation happens in SQL. A single filter builder (``_filtered``) is shared
by every endpoint. Per-submission averages come from a grouped subquery so the
min/max rating filters apply to each submission's average rating.
"""

import csv
import io
import logging
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy import Select, String, case, cast, func, select
from sqlalchemy.orm import Session, selectinload

from app.exceptions import NotFoundError
from app.models import Question, Questionnaire, Rating, Submission
from app.schemas.results import (
    CrossCell,
    CrossResults,
    GroupStat,
    PaginatedSubmissions,
    QuestionAverage,
    RatingDistributionBucket,
    RatingOut,
    ResultsFilters,
    ResultsSummary,
    SubmissionOut,
)
from app.schemas.submission import normalize_city

logger = logging.getLogger(__name__)

MIN_GROUP_SIZE = 3
OTHER_CITY = "Other"
OTHER_GENDER = "other_group"
_EXPORT_CHUNK = 500


def _r(value: Any) -> float | None:
    """Round a DB numeric (float/Decimal/None) to 2 decimals."""
    return None if value is None else round(float(value), 2)


def get_owned_questionnaire(db: Session, questionnaire_id: int, user_id: int) -> Questionnaire:
    """Return the questionnaire or raise 404 if missing or owned by someone else."""
    q = db.scalar(
        select(Questionnaire).where(
            Questionnaire.id == questionnaire_id, Questionnaire.user_id == user_id
        )
    )
    if q is None:
        raise NotFoundError("Questionnaire not found")
    return q


def _sub_avg(questionnaire_id: int) -> Any:
    """Subquery: per-submission average rating."""
    return (
        select(Rating.submission_id.label("sid"), func.avg(Rating.value).label("avg_rating"))
        .join(Submission, Submission.id == Rating.submission_id)
        .where(Submission.questionnaire_id == questionnaire_id)
        .group_by(Rating.submission_id)
        .subquery("sub_avg")
    )


def _filtered(questionnaire_id: int, f: ResultsFilters, *cols: Any) -> tuple[Select[Any], Any]:
    """Shared filter builder.

    Returns ``(select(*cols) FROM submissions JOIN sub_avg WHERE filters, sub_avg)``.
    """
    sa = _sub_avg(questionnaire_id)
    stmt = (
        select(*cols)
        .select_from(Submission)
        .join(sa, sa.c.sid == Submission.id)
        .where(Submission.questionnaire_id == questionnaire_id)
    )
    if f.city:
        stmt = stmt.where(func.lower(func.trim(Submission.city)) == f.city.strip().lower())
    if f.gender:
        stmt = stmt.where(Submission.gender == f.gender)
    if f.min_rating is not None:
        stmt = stmt.where(sa.c.avg_rating >= f.min_rating)
    if f.max_rating is not None:
        stmt = stmt.where(sa.c.avg_rating <= f.max_rating)
    if f.date_from:
        stmt = stmt.where(Submission.submitted_at >= _day_start(f.date_from))
    if f.date_to:
        stmt = stmt.where(Submission.submitted_at < _day_start(f.date_to + timedelta(days=1)))
    return stmt, sa


def _day_start(d: date) -> datetime:
    """UTC midnight of ``d``; date filters are inclusive day ranges (portable, index-friendly)."""
    return datetime(d.year, d.month, d.day, tzinfo=UTC)


def _ids(questionnaire_id: int, f: ResultsFilters) -> Any:
    """Subquery of submission ids matching the filters."""
    stmt, _ = _filtered(questionnaire_id, f, Submission.id)
    return stmt.scalar_subquery()


def _questions(db: Session, questionnaire_id: int) -> list[Question]:
    return list(
        db.scalars(
            select(Question)
            .where(Question.questionnaire_id == questionnaire_id)
            .order_by(Question.position)
        )
    )


def _question_averages(
    db: Session, questions: list[Question], rows: dict[int, Any]
) -> list[QuestionAverage]:
    return [
        QuestionAverage(
            question_id=q.id, text=q.text, position=q.position, average=_r(rows[q.id]) or 0.0
        )
        for q in questions
        if rows.get(q.id) is not None
    ]


def summary(db: Session, questionnaire_id: int, f: ResultsFilters) -> ResultsSummary:
    """Totals, per-question averages and the 1..5 rating distribution."""
    total = db.scalar(_filtered(questionnaire_id, f, func.count(Submission.id))[0]) or 0
    ids = _ids(questionnaire_id, f)
    qavg = {
        qid: avg
        for qid, avg in db.execute(
            select(Rating.question_id, func.avg(Rating.value))
            .where(Rating.submission_id.in_(ids))
            .group_by(Rating.question_id)
        )
    }
    overall = db.scalar(select(func.avg(Rating.value)).where(Rating.submission_id.in_(ids)))
    dist = {
        v: n
        for v, n in db.execute(
            select(Rating.value, func.count(Rating.id))
            .where(Rating.submission_id.in_(ids))
            .group_by(Rating.value)
        ).tuples()
    }
    return ResultsSummary(
        total_submissions=total,
        overall_average=_r(overall),
        question_averages=_question_averages(db, _questions(db, questionnaire_id), qavg),
        distribution=[
            RatingDistributionBucket(rating=i, count=dist.get(i, 0)) for i in range(1, 6)
        ],
    )


def _grouped(
    db: Session,
    questionnaire_id: int,
    f: ResultsFilters,
    key_expr: Any,
    other_label: str,
    display: Callable[[str], str] = str,
) -> list[GroupStat]:
    """Group by ``key_expr``; groups under MIN_GROUP_SIZE merge into ``other_label``."""
    sa_stmt, _ = _filtered(questionnaire_id, f, key_expr.label("k"), func.count().label("n"))
    counts = {k: n for k, n in db.execute(sa_stmt.group_by(key_expr)).tuples()}
    small = [k for k, n in counts.items() if n < MIN_GROUP_SIZE]
    key = case((key_expr.in_(small), other_label), else_=key_expr) if small else key_expr

    stmt, sa = _filtered(questionnaire_id, f, key.label("k"), func.count().label("n"))
    stmt = stmt.add_columns(func.avg(sa.c.avg_rating).label("avg")).group_by(key)
    groups = {k: (n, avg) for k, n, avg in db.execute(stmt).tuples()}

    ids = _ids(questionnaire_id, f)
    sub_key = key
    q_rows = db.execute(
        select(sub_key.label("k"), Rating.question_id, func.avg(Rating.value))
        .select_from(Rating)
        .join(Submission, Submission.id == Rating.submission_id)
        .where(Rating.submission_id.in_(ids))
        .group_by(sub_key, Rating.question_id)
    ).tuples()
    per_group: dict[str, dict[int, Any]] = {}
    for k, qid, avg in q_rows:
        per_group.setdefault(k, {})[qid] = avg

    questions = _questions(db, questionnaire_id)
    result = [
        GroupStat(
            group=k if k == other_label else display(k),
            count=n,
            overall_average=_r(avg),
            question_averages=_question_averages(db, questions, per_group.get(k, {})),
        )
        for k, (n, avg) in groups.items()
    ]
    result.sort(key=lambda g: (g.group == other_label, -g.count, g.group))
    return result


def by_city(db: Session, questionnaire_id: int, f: ResultsFilters) -> list[GroupStat]:
    """Stats per city (case-insensitive); cities with < 3 submissions merge into "Other"."""
    return _grouped(db, questionnaire_id, f, _city_key(), OTHER_CITY, _display_city)


def by_gender(db: Session, questionnaire_id: int, f: ResultsFilters) -> list[GroupStat]:
    """Stats per gender; genders with < 3 submissions merge into "other_group"."""
    return _grouped(db, questionnaire_id, f, _gender_key(), OTHER_GENDER)


def _city_key() -> Any:
    return func.lower(func.trim(Submission.city))


def _display_city(key: str) -> str:
    """Human-friendly label for a normalized (lower-cased) city key."""
    return normalize_city(key)


def _gender_key() -> Any:
    return cast(Submission.gender, String)


def cross(db: Session, questionnaire_id: int, f: ResultsFilters) -> CrossResults:
    """City x Gender matrix of submission count and average rating.

    Merge rule (applied per axis, not per cell): a city with fewer than 3 total
    submissions (under the active filters) is folded into the city "Other"; a
    gender with fewer than 3 total is folded into gender "other_group". Cells are
    then aggregated over the merged axes. Cities are sorted by total count desc
    with "Other" last; empty cells are omitted.
    """
    city_key, gender_key = _city_key(), _gender_key()

    def small_keys(expr: Any) -> list[str]:
        stmt, _ = _filtered(questionnaire_id, f, expr, func.count())
        return [k for k, n in db.execute(stmt.group_by(expr)).tuples() if n < MIN_GROUP_SIZE]

    sc, sg = small_keys(city_key), small_keys(gender_key)
    ck = case((city_key.in_(sc), OTHER_CITY), else_=city_key) if sc else city_key
    gk = case((gender_key.in_(sg), OTHER_GENDER), else_=gender_key) if sg else gender_key
    stmt, sa = _filtered(questionnaire_id, f, ck.label("c"), gk.label("g"), func.count().label("n"))
    stmt = stmt.add_columns(func.avg(sa.c.avg_rating)).group_by(ck, gk)
    rows = list(db.execute(stmt).tuples())

    city_totals: dict[str, int] = {}
    gender_totals: dict[str, int] = {}
    for c, g, n, _avg in rows:
        city_totals[c] = city_totals.get(c, 0) + n
        gender_totals[g] = gender_totals.get(g, 0) + n
    cities = sorted(city_totals, key=lambda c: (c == OTHER_CITY, -city_totals[c], c))
    genders = sorted(gender_totals, key=lambda g: (g == OTHER_GENDER, -gender_totals[g], g))
    return CrossResults(
        cities=[c if c == OTHER_CITY else _display_city(c) for c in cities],
        genders=genders,
        cells=[
            CrossCell(
                city=c if c == OTHER_CITY else _display_city(c), gender=g, count=n, average=_r(a)
            )
            for c, g, n, a in rows
        ],
    )


def list_submissions(
    db: Session, questionnaire_id: int, f: ResultsFilters, page: int, page_size: int
) -> PaginatedSubmissions:
    """Paginated submissions, newest first (ratings eager-loaded, no N+1)."""
    total = db.scalar(_filtered(questionnaire_id, f, func.count(Submission.id))[0]) or 0
    stmt, sa = _filtered(questionnaire_id, f, Submission)
    stmt = (
        stmt.add_columns(sa.c.avg_rating)
        .options(selectinload(Submission.ratings))
        .order_by(Submission.submitted_at.desc(), Submission.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = [_to_out(s, avg) for s, avg in db.execute(stmt).tuples()]
    return PaginatedSubmissions(items=items, total=total, page=page, page_size=page_size)


def _to_out(s: Submission, avg: Any) -> SubmissionOut:
    return SubmissionOut(
        id=s.id,
        questionnaire_id=s.questionnaire_id,
        city=s.city,
        gender=s.gender,
        review_text=s.review_text,
        submitted_at=s.submitted_at,
        average_rating=_r(avg) or 0.0,
        ratings=[
            RatingOut(question_id=r.question_id, value=r.value)
            for r in sorted(s.ratings, key=lambda r: r.question_id)
        ],
    )


def _safe(value: Any) -> Any:
    """Neutralise CSV/formula injection by prefixing risky strings with an apostrophe."""
    if isinstance(value, str) and value and value[0] in ("=", "+", "-", "@", "\t", "\r"):
        return "'" + value
    return value


def export_csv(db: Session, questionnaire_id: int, f: ResultsFilters) -> Iterator[str]:
    """Build the CSV for all matching submissions and return it as chunks."""
    questions = _questions(db, questionnaire_id)
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            _safe(h)
            for h in [
                "submitted_at",
                "city",
                "gender",
                *[q.text for q in questions],
                "average_rating",
                "review",
            ]
        ]
    )
    stmt, sa = _filtered(questionnaire_id, f, Submission)
    stmt = stmt.add_columns(sa.c.avg_rating).order_by(
        Submission.submitted_at.desc(), Submission.id.desc()
    )
    offset = 0
    while True:
        page = list(
            db.execute(
                stmt.options(selectinload(Submission.ratings)).offset(offset).limit(_EXPORT_CHUNK)
            ).tuples()
        )
        if not page:
            break
        for s, avg in page:
            vals = {r.question_id: r.value for r in s.ratings}
            writer.writerow(
                [
                    s.submitted_at.isoformat(),
                    _safe(s.city),
                    s.gender.value,
                    *[vals.get(q.id, "") for q in questions],
                    _r(avg),
                    _safe(s.review_text or ""),
                ]
            )
        offset += _EXPORT_CHUNK
        yield buf.getvalue()
        buf.seek(0)
        buf.truncate(0)
    rest = buf.getvalue()
    if rest or offset == 0:
        yield rest
    logger.info("Exported CSV for questionnaire %s (%d rows scanned)", questionnaire_id, offset)
