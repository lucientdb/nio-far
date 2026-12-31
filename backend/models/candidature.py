from sqlalchemy import Column, DateTime, ForeignKey, Integer, LargeBinary, String, Text, UniqueConstraint
from sqlalchemy.orm import deferred, relationship
from sqlalchemy.sql import func

from database import Base


class Candidature(Base):
    __tablename__ = "candidatures"
    __table_args__ = (UniqueConstraint("job_id", "user_id", name="uq_candidature_job_user"),)

    id = Column(Integer, primary_key=True, index=True)
    # Suppression de l'offre ou du compte : la base efface aussi la candidature et son CV.
    job_id = Column(Integer, ForeignKey("jobs.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    message = Column(Text, nullable=True)
    statut = Column(String(20), nullable=False, default="envoyee", server_default="envoyee")
    # Chiffré (voir core/cv_storage.py), chargé seulement au téléchargement.
    # Remis à NULL quand la durée de conservation est dépassée.
    cv_chiffre = deferred(Column(LargeBinary, nullable=True))
    cv_type = Column(String(10), nullable=False)
    cv_expire_le = Column(DateTime(timezone=True), nullable=False, index=True)
    cv_consulte_le = Column(DateTime(timezone=True), nullable=True)
    consentement_le = Column(DateTime(timezone=True), nullable=False)
    cree_le = Column(DateTime(timezone=True), server_default=func.now())

    job = relationship("Job")
    candidat = relationship("User")
