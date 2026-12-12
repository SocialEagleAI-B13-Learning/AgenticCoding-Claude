"""ratings.question_id: ON DELETE CASCADE and index

Deleting a questionnaire that has submissions failed because ratings still
referenced the questions being deleted.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-12
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

FK_NAME = "ratings_question_id_fkey"


def upgrade() -> None:
    op.drop_constraint(FK_NAME, "ratings", type_="foreignkey")
    op.create_foreign_key(
        FK_NAME, "ratings", "questions", ["question_id"], ["id"], ondelete="CASCADE"
    )
    op.create_index("ix_ratings_question_id", "ratings", ["question_id"])


def downgrade() -> None:
    op.drop_index("ix_ratings_question_id", table_name="ratings")
    op.drop_constraint(FK_NAME, "ratings", type_="foreignkey")
    op.create_foreign_key(FK_NAME, "ratings", "questions", ["question_id"], ["id"])
