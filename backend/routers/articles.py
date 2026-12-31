"""Articles : actualités, dossiers et conseils."""
from typing import Annotated, Literal, Optional

from fastapi import APIRouter, Depends, Query, status
from pydantic import BaseModel, StringConstraints, model_validator
from sqlalchemy import func
from sqlalchemy.orm import Session, defer, joinedload

from core.deps import get_optional_user
from core.permissions import require_roles
from core.publication import (
    EDITOR_ROLES, StatutUpdate, Texte, auteur_public, charger, charger_modifiable,
    charger_visible, prevenir_admins, prevenir_auteur, statut_initial,
)
from core.rate_limit import rate_limiter
from database import get_db
from models import Article, User
from models.editorial import STATUT_PUBLIE
from models.user import UserRole

router = APIRouter()

Categorie = Literal["actualite", "droits", "sante", "education", "emploi", "technologie", "culture"]
# Seules sources d'images autorisées par la CSP du site
ImageUrl = Annotated[str, StringConstraints(
    strip_whitespace=True, max_length=500,
    pattern=r"^$|^/static/articles/[A-Za-z0-9_.-]+$|^https://res\.cloudinary\.com/[^\s\"'<>]+$",
)]


class ArticleData(BaseModel):
    titre: Texte(200, 3)
    resume: Texte(400, 10)
    contenu: Texte(50000, 50)
    categorie: Categorie
    image_url: Optional[ImageUrl] = None
    image_alt: Optional[Texte(300, 0)] = None

    @model_validator(mode="after")
    def _image_decrite(self):
        self.image_url = self.image_url or None
        self.image_alt = self.image_alt or None
        if self.image_url and not self.image_alt:
            raise ValueError("Décrivez l'image pour les personnes qui ne la voient pas")
        return self


def _dict(a: Article, contenu: bool = True) -> dict:
    data = {
        "id": a.id,
        "titre": a.titre,
        "resume": a.resume,
        "categorie": a.categorie,
        "image_url": a.image_url,
        "image_alt": a.image_alt,
        "statut": a.statut,
        "publie_le": a.publie_le.isoformat() if a.publie_le else None,
        "auteur": auteur_public(a.auteur),
        "cree_le": a.cree_le.isoformat(),
    }
    if contenu:
        data["contenu"] = a.contenu
    return data


@router.get("/")
def list_articles(
    categorie: Optional[Categorie] = None,
    exclure: Optional[int] = Query(None, description="Article à laisser de côté (« à lire aussi »)"),
    skip: int = Query(0, ge=0),
    limit: int = Query(12, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(Article).filter(Article.statut == STATUT_PUBLIE)
    if categorie:
        query = query.filter(Article.categorie == categorie)
    if exclure:
        query = query.filter(Article.id != exclure)
    items = (
        query.options(joinedload(Article.auteur), defer(Article.contenu))
        .order_by(Article.publie_le.desc(), Article.id.desc()).offset(skip).limit(limit).all()
    )
    return {"total": query.count(), "items": [_dict(a, contenu=False) for a in items]}


@router.get("/me")
def mes_articles(
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    """Mes articles ; pour un admin, ceux de tout le monde."""
    query = db.query(Article).options(joinedload(Article.auteur))
    if current_user.role != UserRole.admin:
        query = query.filter(Article.user_id == current_user.id)
    return [_dict(a) for a in query.order_by(Article.cree_le.desc()).all()]


@router.get("/{article_id}")
def get_article(
    article_id: int,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return _dict(charger_visible(db, Article, article_id, current_user))


@router.post("/", status_code=status.HTTP_201_CREATED)
def create_article(
    data: ArticleData,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
    _rl: None = rate_limiter(20, 3600, "publication"),
):
    a = Article(**data.model_dump(), user_id=current_user.id, statut=statut_initial(current_user))
    if a.statut == STATUT_PUBLIE:
        a.publie_le = func.now()
    db.add(a)
    prevenir_admins(db, a, "Article")
    db.commit()
    return _dict(a)


@router.put("/{article_id}")
def update_article(
    article_id: int,
    data: ArticleData,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    a = charger_modifiable(db, Article, article_id, current_user)
    for field, value in data.model_dump().items():
        setattr(a, field, value)
    if current_user.role != UserRole.admin:
        deja_en_attente = a.statut == statut_initial(current_user)
        a.statut = statut_initial(current_user)
        if not deja_en_attente:
            prevenir_admins(db, a, "Article")
    db.commit()
    return _dict(a)


@router.put("/{article_id}/statut")
def changer_statut(
    article_id: int,
    data: StatutUpdate,
    current_user: User = Depends(require_roles(UserRole.admin)),
    db: Session = Depends(get_db),
):
    a = charger(db, Article, article_id)
    if a.statut != data.statut:
        a.statut = data.statut
        if a.statut == STATUT_PUBLIE and a.publie_le is None:
            a.publie_le = func.now()
        prevenir_auteur(db, a, "Article", current_user)
        db.commit()
    return _dict(a)


@router.delete("/{article_id}")
def delete_article(
    article_id: int,
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    db: Session = Depends(get_db),
):
    db.delete(charger_modifiable(db, Article, article_id, current_user))
    db.commit()
    return {"message": "Article supprimé"}
