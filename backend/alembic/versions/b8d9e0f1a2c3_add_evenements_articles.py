"""add evenements and articles tables

Revision ID: b8d9e0f1a2c3
Revises: f2a3b4c5d6e7
Create Date: 2026-12-31
"""
from alembic import op
import sqlalchemy as sa

revision = "b8d9e0f1a2c3"
down_revision = "f2a3b4c5d6e7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "evenements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("titre", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("categorie", sa.String(50), nullable=False),
        sa.Column("debut", sa.DateTime(timezone=True), nullable=False),
        sa.Column("fin", sa.DateTime(timezone=True), nullable=False),
        sa.Column("lieu", sa.String(300), nullable=True),
        sa.Column("ville", sa.String(100), nullable=True),
        sa.Column("en_ligne", sa.Boolean(), nullable=False),
        sa.Column("gratuit", sa.Boolean(), nullable=False),
        sa.Column("organisateur", sa.String(200), nullable=False),
        sa.Column("lien", sa.String(500), nullable=True),
        sa.Column("accessibilite", sa.String(300), nullable=True),
        sa.Column("statut", sa.String(20), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("cree_le", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    for col in ("id", "categorie", "debut", "statut", "user_id"):
        op.create_index(f"ix_evenements_{col}", "evenements", [col])

    op.create_table(
        "articles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("titre", sa.String(200), nullable=False),
        sa.Column("resume", sa.String(400), nullable=False),
        sa.Column("contenu", sa.Text(), nullable=False),
        sa.Column("categorie", sa.String(50), nullable=False),
        sa.Column("image_url", sa.String(500), nullable=True),
        sa.Column("image_alt", sa.String(300), nullable=True),
        sa.Column("statut", sa.String(20), nullable=False),
        sa.Column("publie_le", sa.DateTime(timezone=True), nullable=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("cree_le", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
    )
    for col in ("id", "categorie", "statut", "publie_le", "user_id"):
        op.create_index(f"ix_articles_{col}", "articles", [col])


def downgrade() -> None:
    op.drop_table("articles")
    op.drop_table("evenements")
