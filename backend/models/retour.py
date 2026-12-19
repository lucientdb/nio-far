from sqlalchemy import Column, Integer, String, Text, DateTime
from sqlalchemy.sql import func
from database import Base


class Retour(Base):
    """Retour d'un testeur (formulaire public /retour, sans compte)."""
    __tablename__ = "retours"

    id = Column(Integer, primary_key=True, index=True)
    nom = Column(String(120), nullable=True)
    contact = Column(String(200), nullable=True)
    profil = Column(String(60), nullable=False)
    note = Column(Integer, nullable=False)
    points_positifs = Column(Text, nullable=True)
    difficultes = Column(Text, nullable=True)
    suggestions = Column(Text, nullable=True)
    page = Column(String(200), nullable=True)
    cree_le = Column(DateTime(timezone=True), server_default=func.now())
