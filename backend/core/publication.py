"""
Règles communes aux événements et aux articles.

- Les comptes expert, entreprise, ONG et admin peuvent proposer un contenu.
- Celui d'un admin est publié tout de suite ; les autres attendent sa validation.
- Un contenu modifié par son auteur (non admin) repasse en validation.
"""
from typing import Annotated, Literal, Optional
from urllib.parse import urlsplit

from fastapi import HTTPException
from pydantic import AfterValidator, BaseModel, StringConstraints
from sqlalchemy.orm import Session, joinedload

from models import Notification, User
from models.editorial import STATUT_EN_ATTENTE, STATUT_PUBLIE
from models.user import UserRole

EDITOR_ROLES = (UserRole.expert, UserRole.entreprise, UserRole.ong, UserRole.admin)
PAGE_GESTION = "/dashboard/publications"


def Texte(max_length: int, min_length: int = 1):
    """Texte sans espaces autour, de longueur bornée."""
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


def _lien_http(value: Optional[str]) -> Optional[str]:
    """Refuse javascript:, data:… : ce lien est affiché dans un <a href>."""
    if not value:
        return None
    try:
        parts = urlsplit(value)
        valide = parts.scheme in ("http", "https") and bool(parts.hostname)
    except ValueError:
        valide = False
    if not valide:
        raise ValueError("Le lien doit commencer par http:// ou https://")
    return value


LienHttp = Annotated[
    Optional[Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]],
    AfterValidator(_lien_http),
]


class StatutUpdate(BaseModel):
    statut: Literal["publie", "refuse"]


def auteur_public(user: User) -> dict:
    """Nom affiché en public : celui de l'organisation s'il existe, sinon la personne."""
    return {
        "id": user.id,
        "nom": user.entreprise_nom or f"{user.prenom} {user.nom}",
        "role": user.role.value,
    }


def statut_initial(user: User) -> str:
    return STATUT_PUBLIE if user.role == UserRole.admin else STATUT_EN_ATTENTE


def charger(db: Session, model, item_id: int):
    item = db.query(model).options(joinedload(model.auteur)).filter(model.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Contenu non trouvé")
    return item


def charger_visible(db: Session, model, item_id: int, user: User | None):
    """Un contenu non publié n'existe que pour son auteur et les admins."""
    item = charger(db, model, item_id)
    if item.statut != STATUT_PUBLIE and not (user and (user.role == UserRole.admin or user.id == item.user_id)):
        raise HTTPException(status_code=404, detail="Contenu non trouvé")
    return item


def charger_modifiable(db: Session, model, item_id: int, user: User):
    item = charger_visible(db, model, item_id, user)
    if user.role != UserRole.admin and (item.user_id != user.id or user.role not in EDITOR_ROLES):
        raise HTTPException(status_code=403, detail="Modification non autorisée")
    return item


def prevenir_admins(db: Session, item, libelle: str) -> None:
    if item.statut != STATUT_EN_ATTENTE:
        return
    for (admin_id,) in db.query(User.id).filter(User.role == UserRole.admin, User.est_actif == True):
        db.add(Notification(
            user_id=admin_id, type="moderation", title=f"{libelle} à valider",
            content=f"« {item.titre[:150]} » attend votre validation.", data=PAGE_GESTION,
        ))


def prevenir_auteur(db: Session, item, libelle: str, admin: User) -> None:
    if item.user_id == admin.id:
        return
    publie = item.statut == STATUT_PUBLIE
    db.add(Notification(
        user_id=item.user_id, type="moderation",
        title=f"{libelle} {'publié' if publie else 'refusé'}",
        content=f"« {item.titre[:150]} » {'est maintenant en ligne.' if publie else 'n’a pas été retenu.'}",
        data=PAGE_GESTION,
    ))
