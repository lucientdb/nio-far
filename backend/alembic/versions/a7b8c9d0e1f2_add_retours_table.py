"""add retours table (retours des testeurs)

Revision ID: a7b8c9d0e1f2
Revises: f2a3b4c5d6e7
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "a7b8c9d0e1f2"
down_revision: Union[str, Sequence[str], None] = "f2a3b4c5d6e7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "retours",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("nom", sa.String(length=120), nullable=True),
        sa.Column("contact", sa.String(length=200), nullable=True),
        sa.Column("profil", sa.String(length=60), nullable=False),
        sa.Column("note", sa.Integer(), nullable=False),
        sa.Column("points_positifs", sa.Text(), nullable=True),
        sa.Column("difficultes", sa.Text(), nullable=True),
        sa.Column("suggestions", sa.Text(), nullable=True),
        sa.Column("page", sa.String(length=200), nullable=True),
        sa.Column("cree_le", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=True),
        sa.PrimaryKeyConstraint("id"),
        if_not_exists=True,
    )
    op.create_index(op.f("ix_retours_id"), "retours", ["id"], unique=False, if_not_exists=True)


def downgrade() -> None:
    op.drop_index(op.f("ix_retours_id"), table_name="retours")
    op.drop_table("retours")
