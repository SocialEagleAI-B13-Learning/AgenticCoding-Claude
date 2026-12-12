"""Helpers for the database URL."""


def normalize_database_url(url: str) -> str:
    """Pin plain PostgreSQL URLs to the psycopg2 driver listed in requirements.txt.

    SQLAlchemy 2.1+ treats ``postgresql://`` as psycopg (v3), which is not installed, so an
    unqualified URL would crash at startup. Explicit driver URLs and non-PostgreSQL URLs
    (e.g. SQLite in tests) are returned unchanged.
    """
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg2://" + url[len(prefix) :]
    return url
