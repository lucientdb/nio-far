from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, select

from database import get_db
from models import (
    User, Post, Job, Temoignage, Expert, Podcast, Forum,
    Ressource, AnnuaireService, Photo, Evenement, Article,
)
from models.editorial import STATUT_PUBLIE

router = APIRouter()


def _count(model, flag):
    return select(func.count(model.id)).where(flag == True).scalar_subquery()


@router.get("/public")
def public_stats(db: Session = Depends(get_db)):
    """Tous les compteurs en une seule requête SQL (un seul aller-retour vers la base)."""
    row = db.execute(
        select(
            _count(User, User.est_actif).label("users_count"),
            _count(Post, Post.est_publie).label("posts_count"),
            _count(Job, Job.est_actif).label("jobs_count"),
            _count(Temoignage, Temoignage.est_publie).label("temoignages_count"),
            _count(Expert, Expert.est_actif).label("experts_count"),
            _count(Podcast, Podcast.est_publie).label("podcasts_count"),
            _count(Forum, Forum.est_actif).label("forums_count"),
            _count(Ressource, Ressource.est_actif).label("ressources_count"),
            _count(AnnuaireService, AnnuaireService.est_actif).label("services_count"),
            _count(Photo, Photo.est_publie).label("photos_count"),
            select(func.count(Evenement.id))
            .where(Evenement.statut == STATUT_PUBLIE, Evenement.fin >= func.now())
            .scalar_subquery().label("evenements_count"),
            select(func.count(Article.id))
            .where(Article.statut == STATUT_PUBLIE)
            .scalar_subquery().label("articles_count"),
        )
    ).one()
    return {k: v or 0 for k, v in row._mapping.items()}
