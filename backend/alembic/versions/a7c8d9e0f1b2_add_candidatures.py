"""add candidatures

Revision ID: a7c8d9e0f1b2
Revises: f2a3b4c5d6e7
Create Date: 2026-12-31
"""
from alembic import op
import sqlalchemy as sa

revision = "a7c8d9e0f1b2"
down_revision = "f2a3b4c5d6e7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "candidatures",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("job_id", sa.Integer(), sa.ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column("statut", sa.String(20), nullable=False, server_default="envoyee"),
        sa.Column("cv_chiffre", sa.LargeBinary(), nullable=True),
        sa.Column("cv_type", sa.String(10), nullable=False),
        sa.Column("cv_expire_le", sa.DateTime(timezone=True), nullable=False),
        sa.Column("cv_consulte_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column("consentement_le", sa.DateTime(timezone=True), nullable=False),
        sa.Column("cree_le", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("job_id", "user_id", name="uq_candidature_job_user"),
    )
    for col in ("id", "job_id", "user_id", "cv_expire_le"):
        op.create_index(f"ix_candidatures_{col}", "candidatures", [col])


def downgrade() -> None:
    op.drop_table("candidatures")
