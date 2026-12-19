"""
Retours des testeurs (QR code de la présentation → /retour).

- POST /api/retours/   : public, sans compte
- GET  /api/retours/   : réservé aux admins (lecture des retours)

Si FEEDBACK_EMAIL est défini et qu'un service d'email est configuré (Brevo, Resend
ou SMTP), chaque retour est aussi envoyé par email. L'échec d'envoi n'empêche pas
l'enregistrement.
"""
import logging
import os
from typing import Literal, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from core.deps import require_admin
from core.email_service import send_email, EmailSendError
from database import get_db, engine
from models import Retour, User

router = APIRouter()
logger = logging.getLogger("retours")

PROFILS = ("personne_handicapee", "proche", "organisation", "expert", "partenaire", "autre")
PROFIL_LABELS = {
    "personne_handicapee": "Personne en situation de handicap",
    "proche": "Proche / aidant",
    "organisation": "Entreprise / ONG / association",
    "expert": "Expert / professionnel",
    "partenaire": "Partenaire / institution",
    "autre": "Autre",
}

_table_ready = False


def _ensure_table() -> None:
    """Crée la table au premier usage si la base n'a pas encore été migrée."""
    global _table_ready
    if not _table_ready:
        Retour.__table__.create(bind=engine, checkfirst=True)
        _table_ready = True


class RetourCreate(BaseModel):
    nom: Optional[str] = Field(default=None, max_length=120)
    contact: Optional[str] = Field(default=None, max_length=200)
    profil: Literal["personne_handicapee", "proche", "organisation", "expert", "partenaire", "autre"]
    note: int = Field(ge=1, le=5)
    points_positifs: Optional[str] = Field(default=None, max_length=3000)
    difficultes: Optional[str] = Field(default=None, max_length=3000)
    suggestions: Optional[str] = Field(default=None, max_length=3000)
    page: Optional[str] = Field(default=None, max_length=200)
    # Champ piège anti-robots : doit rester vide
    site_web: Optional[str] = None


def _clean(v: Optional[str]) -> Optional[str]:
    v = (v or "").strip()
    return v or None


def _to_dict(r: Retour) -> dict:
    return {
        "id": r.id,
        "nom": r.nom,
        "contact": r.contact,
        "profil": r.profil,
        "profil_label": PROFIL_LABELS.get(r.profil, r.profil),
        "note": r.note,
        "points_positifs": r.points_positifs,
        "difficultes": r.difficultes,
        "suggestions": r.suggestions,
        "page": r.page,
        "cree_le": r.cree_le.isoformat() if r.cree_le else None,
    }


def _notify(data: dict) -> None:
    to = os.getenv("FEEDBACK_EMAIL", "").strip()
    if not to:
        return
    body = (
        f"Nouveau retour sur Nio-Far (note {data['note']}/5)\n\n"
        f"Nom : {data['nom'] or '—'}\n"
        f"Contact : {data['contact'] or '—'}\n"
        f"Profil : {data['profil_label']}\n\n"
        f"Ce qui a plu :\n{data['points_positifs'] or '—'}\n\n"
        f"Ce qui bloque :\n{data['difficultes'] or '—'}\n\n"
        f"Suggestions :\n{data['suggestions'] or '—'}\n"
    )
    try:
        send_email(to, f"Nio-Far — nouveau retour ({data['note']}/5)", body)
    except EmailSendError as exc:
        logger.warning("Retour %s enregistré mais email non envoyé : %s", data["id"], exc)


@router.post("/", status_code=201)
def create_retour(data: RetourCreate, background: BackgroundTasks, db: Session = Depends(get_db)):
    if data.site_web:
        # Robot : on fait comme si tout allait bien
        return {"message": "Merci pour votre retour !"}
    if not any(_clean(x) for x in (data.points_positifs, data.difficultes, data.suggestions)):
        raise HTTPException(status_code=422, detail="Écrivez au moins un commentaire.")

    _ensure_table()
    r = Retour(
        nom=_clean(data.nom),
        contact=_clean(data.contact),
        profil=data.profil,
        note=data.note,
        points_positifs=_clean(data.points_positifs),
        difficultes=_clean(data.difficultes),
        suggestions=_clean(data.suggestions),
        page=_clean(data.page),
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    background.add_task(_notify, _to_dict(r))
    return {"message": "Merci pour votre retour !", "id": r.id}


@router.get("/")
def list_retours(current_user: User = Depends(require_admin), db: Session = Depends(get_db)):
    _ensure_table()
    items = db.query(Retour).order_by(Retour.cree_le.desc()).all()
    notes = [r.note for r in items]
    return {
        "total": len(items),
        "moyenne": round(sum(notes) / len(notes), 1) if notes else None,
        "retours": [_to_dict(r) for r in items],
    }
