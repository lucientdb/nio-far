"""Agenda : événements, formations et rencontres."""
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, Query, Response, status
from pydantic import BaseModel, model_validator
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from core.deps import get_optional_user
from core.permissions import require_roles
from core.publication import (
    EDITOR_ROLES, LienHttp, StatutUpdate, Texte, auteur_public, charger, charger_modifiable,
    charger_visible, prevenir_admins, prevenir_auteur, statut_initial,
)
from core.rate_limit import rate_limiter
from database import get_db
from models import Evenement, User
from models.editorial import STATUT_PUBLIE
from models.user import UserRole

router = APIRouter()

Categorie = Literal["formation", "conference", "atelier", "rencontre", "sport", "culture", "sante", "emploi"]
Amenagement = Literal["fauteuil", "lsf", "sous_titres", "braille", "audiodescription", "accompagnement"]


class EvenementData(BaseModel):
    titre: Texte(200, 3)
    description: Texte(5000, 10)
    categorie: Categorie
    debut: datetime
    fin: datetime
    lieu: Optional[Texte(300, 0)] = None
    ville: Optional[Texte(100, 0)] = None
    en_ligne: bool = False
    gratuit: bool = True
    organisateur: Texte(200, 2)
    lien: LienHttp = None
    accessibilite: list[Amenagement] = []

    @model_validator(mode="after")
    def _coherence(self):
        # Sans fuseau, l'heure est celle de Dakar, qui est toujours UTC+0
        self.debut = self.debut if self.debut.tzinfo else self.debut.replace(tzinfo=timezone.utc)
        self.fin = self.fin if self.fin.tzinfo else self.fin.replace(tzinfo=timezone.utc)
        if self.fin < self.debut:
            raise ValueError("La fin doit être après le début")
        if not self.en_ligne and not self.ville:
            raise ValueError("Indiquez la ville, ou cochez « en ligne »")
        return self


def _colonnes(data: EvenementData) -> dict:
    values = data.model_dump()
    values["accessibilite"] = ",".join(dict.fromkeys(data.accessibilite)) or None
    values["lieu"] = values["lieu"] or None
    values["ville"] = values["ville"] or None
    return values


def _dict(e: Evenement) -> dict:
    return {
        "id": e.id,
        "titre": e.titre,
        "description": e.description,
        "categorie": e.categorie,
        "debut": e.debut.isoformat(),
        "fin": e.fin.isoformat(),
        "lieu": e.lieu,
        "ville": e.ville,
        "en_ligne": e.en_ligne,
        "gratuit": e.gratuit,
        "organisateur": e.organisateur,
        "lien": e.lien,
        "accessibilite": e.accessibilite.split(",") if e.accessibilite else [],
        "statut": e.statut,
        "auteur": auteur_public(e.auteur),
        "cree_le": e.cree_le.isoformat(),
    }


@router.get("/")
def list_evenements(
    periode: Literal["a_venir", "passes", "tous"] = "a_venir",
    du: Optional[datetime] = None,
    au: Optional[datetime] = None,
    categorie: Optional[Categorie] = None,
    ville: Optional[str] = Query(None, max_length=100),
    en_ligne: Optional[bool] = None,
    gratuit: Optional[bool] = None,
    accessibilite: Optional[Amenagement] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(20, ge=1, le=200),
    db: Session = Depends(get_db),
):
    """Événements publiés. `du`/`au` gardent ceux qui se déroulent, même en partie, dans l'intervalle."""
    query = db.query(Evenement).filter(Evenement.statut == STATUT_PUBLIE)
    if periode == "a_venir":
        query = query.filter(Evenement.fin >= func.now())
    elif periode == "passes":
        query = query.filter(Evenement.fin < func.now())
    if du:
        query = query.filter(Evenement.fin >= du)
    if au:
        query = query.filter(Evenement.debut < au)
    if categorie:
        query = query.filter(Evenement.categorie == categorie)
    if ville:
        query = query.filter(func.lower(Evenement.ville) == ville.strip().lower())
    if en_ligne is not None:
        query = query.filter(Evenement.en_ligne == en_ligne)
    if gratuit is not None:
        query = query.filter(Evenement.gratuit == gratuit)
    if accessibilite:
        query = query.filter(Evenement.accessibilite.contains(accessibilite, autoescape=True))

    ordre = Evenement.debut.desc() if periode == "passes" else Evenement.debut.asc()
    items = (
        query.options(joinedload(Evenement.auteur)).order_by(ordre, Evenement.id).offset(skip).limit(limit).all()
    )
    return {"total": query.count(), "items": [_dict(e) for e in items]}


@router.get("/villes")
def list_villes(db: Session = Depends(get_db)):
    rows = (
        db.query(func.min(Evenement.ville))
        .filter(Evenement.statut == STATUT_PUBLIE, Evenement.ville.isnot(None))
        .group_by(func.lower(Evenement.ville))
        .order_by(func.lower(Evenement.ville))
        .all()
    )
    return [v for (v,) in rows]


@router.get("/me")
def mes_evenements(
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    """Mes événements ; pour un admin, ceux de tout le monde."""
    query = db.query(Evenement).options(joinedload(Evenement.auteur))
    if current_user.role != UserRole.admin:
        query = query.filter(Evenement.user_id == current_user.id)
    return [_dict(e) for e in query.order_by(Evenement.cree_le.desc()).all()]


@router.get("/{evenement_id}")
def get_evenement(
    evenement_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _dict(charger_visible(db, Evenement, evenement_id, current_user))


def _ics_texte(value: str) -> str:
    value = value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,")
    return value.replace("\r\n", "\n").replace("\r", "\n").replace("\n", "\\n")


def _ics_plier(line: str) -> str:
    """RFC 5545 : une ligne ne dépasse pas 75 octets, la suite commence par une espace."""
    out, courant = [], ""
    for char in line:
        if len((courant + char).encode()) > 74:
            out.append(courant)
            courant = " "
        courant += char
    return "\r\n".join([*out, courant])


@router.get("/{evenement_id}/calendrier.ics")
def telecharger_ics(evenement_id: int, db: Session = Depends(get_db)):
    """Fichier à ouvrir avec Google Agenda, Outlook ou le calendrier du téléphone."""
    e = charger_visible(db, Evenement, evenement_id, None)
    fmt = "%Y%m%dT%H%M%SZ"
    fin = e.fin if e.fin > e.debut else e.debut + timedelta(hours=1)
    lieu = ", ".join(p for p in (e.lieu, e.ville) if p) or "En ligne"
    lignes = [
        "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Nio Far//Agenda//FR", "BEGIN:VEVENT",
        f"UID:evenement-{e.id}@nio-far",
        f"DTSTAMP:{e.cree_le.astimezone(timezone.utc).strftime(fmt)}",
        f"DTSTART:{e.debut.astimezone(timezone.utc).strftime(fmt)}",
        f"DTEND:{fin.astimezone(timezone.utc).strftime(fmt)}",
        f"SUMMARY:{_ics_texte(e.titre)}",
        f"DESCRIPTION:{_ics_texte(e.description)}",
        f"LOCATION:{_ics_texte(lieu)}",
        *([f"URL:{''.join(e.lien.split())}"] if e.lien else []),
        "END:VEVENT", "END:VCALENDAR",
    ]
    return Response(
        "\r\n".join(_ics_plier(ligne) for ligne in lignes) + "\r\n",
        media_type="text/calendar; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="nio-far-evenement-{e.id}.ics"'},
    )


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_evenement(
    data: EvenementData,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
    _rl: None = rate_limiter(20, 3600, "publication"),
):
    e = Evenement(**_colonnes(data), user_id=current_user.id, statut=statut_initial(current_user))
    db.add(e)
    prevenir_admins(db, e, "Événement")
    db.commit()
    return _dict(e)


@router.put("/{evenement_id}")
def update_evenement(
    evenement_id: int,
    data: EvenementData,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    e = charger_modifiable(db, Evenement, evenement_id, current_user)
    for field, value in _colonnes(data).items():
        setattr(e, field, value)
    if current_user.role != UserRole.admin:
        deja_en_attente = e.statut == statut_initial(current_user)
        e.statut = statut_initial(current_user)
        if not deja_en_attente:
            prevenir_admins(db, e, "Événement")
    db.commit()
    return _dict(e)


@router.put("/{evenement_id}/statut")
def changer_statut(
    evenement_id: int,
    data: StatutUpdate,
    current_user: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
):
    e = charger(db, Evenement, evenement_id)
    if e.statut != data.statut:
        e.statut = data.statut
        prevenir_auteur(db, e, "Événement", current_user)
        db.commit()
    return _dict(e)


@router.delete("/{evenement_id}")
def delete_evenement(
    evenement_id: int,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    db.delete(charger_modifiable(db, Evenement, evenement_id, current_user))
    db.commit()
    return {"message": "Événement supprimé"}
