"""Contenus éditoriaux : événements de l'agenda et articles."""
from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base

STATUT_EN_ATTENTE = "en_attente"
STATUT_PUBLIE = "publie"
STATUT_REFUSE = "refuse"


class Evenement(Base):
    __tablename__ = "evenements"

    id = Column(Integer, primary_key=True, index=True)
    titre = Column(String(200), nullable=False)
    description = Column(Text, nullable=False)
    categorie = Column(String(50), nullable=False, index=True)
    debut = Column(DateTime(timezone=True), nullable=False, index=True)
    fin = Column(DateTime(timezone=True), nullable=False)
    lieu = Column(String(300), nullable=True)
    ville = Column(String(100), nullable=True)
    en_ligne = Column(Boolean, nullable=False, default=False)
    gratuit = Column(Boolean, nullable=False, default=True)
    organisateur = Column(String(200), nullable=False)
    lien = Column(String(500), nullable=True)               # page d'inscription ou d'information
    accessibilite = Column(String(300), nullable=True)      # codes séparés par des virgules
    statut = Column(String(20), nullable=False, default=STATUT_EN_ATTENTE, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cree_le = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    auteur = relationship("User")


class Article(Base):
    __tablename__ = "articles"

    id = Column(Integer, primary_key=True, index=True)
    titre = Column(String(200), nullable=False)
    resume = Column(String(400), nullable=False)
    contenu = Column(Text, nullable=False)
    categorie = Column(String(50), nullable=False, index=True)
    image_url = Column(String(500), nullable=True)
    image_alt = Column(String(300), nullable=True)
    statut = Column(String(20), nullable=False, default=STATUT_EN_ATTENTE, index=True)
    publie_le = Column(DateTime(timezone=True), nullable=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cree_le = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    auteur = relationship("User")
