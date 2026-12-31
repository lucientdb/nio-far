"""
Recherche avancée dans tous les contenus publics du site.

Insensible aux accents et à la casse ; tous les mots doivent être présents.
Seuls les contenus publiés sont interrogés, et jamais les membres, leurs messages
ni les coordonnées : ces données n'ont rien à faire dans un index public.
"""
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import DateTime, String, and_, case, cast, func, literal, null, or_, select, union_all
from sqlalchemy.orm import Session

from core.rate_limit import rate_limiter
from database import get_db
from models import (
    AnnuaireService, Article, Evenement, Expert, Forum, Job, Podcast, Post, Ressource, Temoignage,
)
from models.editorial import STATUT_PUBLIE

router = APIRouter()

TypeContenu = Literal[
    "article", "evenement", "emploi", "guide", "service", "expert", "podcast", "discussion", "temoignage",
]
PERIODES = {"semaine": 7, "mois": 30, "annee": 365}
MAX_MOTS = 8
EXTRAIT = 220

_ACCENTS = "àâäáãåçéèêëíìîïñóòôöõúùûüýÿ’"
_SANS = "aaaaaaceeeeiiiinooooouuuuyy'"


def normaliser(texte: str) -> str:
    return texte.lower().replace("œ", "oe").translate(str.maketrans(_ACCENTS, _SANS))


def _norm(col):
    return func.translate(func.replace(func.lower(func.coalesce(col, "")), "œ", "oe"), _ACCENTS, _SANS)


def _sources():
    """Pour chaque type : modèle, titre, sous-titre, texte principal, autres champs cherchés, ville,
    date affichée, filtre de visibilité."""
    now = func.now()
    return {
        "article": (Article, Article.titre, Article.categorie, Article.resume, [Article.contenu], None,
                    Article.publie_le, Article.statut == STATUT_PUBLIE),
        "evenement": (Evenement, Evenement.titre, Evenement.organisateur, Evenement.description,
                      [Evenement.lieu, Evenement.ville, Evenement.categorie], Evenement.ville,
                      Evenement.debut, Evenement.statut == STATUT_PUBLIE),
        "emploi": (Job, Job.titre, Job.entreprise, Job.description, [Job.type_contrat, Job.lieu], Job.lieu,
                   Job.cree_le, and_(Job.est_actif == True, or_(Job.expire_le.is_(None), Job.expire_le > now))),
        "guide": (Ressource, Ressource.titre, Ressource.categorie, Ressource.description, [], None,
                  Ressource.cree_le, Ressource.est_actif == True),
        "service": (AnnuaireService, AnnuaireService.nom, AnnuaireService.sigle, AnnuaireService.description,
                    [AnnuaireService.missions, AnnuaireService.villes, AnnuaireService.categorie],
                    AnnuaireService.villes, AnnuaireService.cree_le, AnnuaireService.est_actif == True),
        "expert": (Expert, Expert.nom, Expert.organisation, Expert.specialite, [Expert.ville], Expert.ville,
                   Expert.cree_le, Expert.est_actif == True),
        "podcast": (Podcast, Podcast.titre, None, Podcast.description, [], None,
                    Podcast.cree_le, Podcast.est_publie == True),
        "discussion": (Post, Post.titre, None, Post.contenu, [], None, Post.cree_le,
                       and_(Post.est_publie == True, Post.forum.has(Forum.est_actif == True))),
        "temoignage": (Temoignage, Temoignage.titre, None, Temoignage.contenu, [], None,
                       Temoignage.cree_le, Temoignage.est_publie == True),
    }


def _select(type_, source, mots, ville, depuis):
    model, titre, sous_titre, texte, autres, col_ville, date, visible = source
    if ville and col_ville is None:
        return None  # ce type de contenu n'a pas de ville
    titre_n = _norm(titre)
    corps_n = _norm(func.concat_ws(" ", sous_titre if sous_titre is not None else "", texte, *autres))

    score = literal(0)
    conditions = [visible]
    for mot in mots:
        dans_titre = titre_n.contains(mot, autoescape=True)
        conditions.append(or_(dans_titre, corps_n.contains(mot, autoescape=True)))
        score = score + case((titre_n.startswith(mot, autoescape=True), 4), (dans_titre, 3), else_=1)
    if ville:
        conditions.append(_norm(col_ville).contains(ville, autoescape=True))
    # Un événement s'affiche avec sa date de début, mais « récent » veut dire publié récemment
    recence = model.cree_le if model is Evenement else date
    if depuis:
        conditions.append(recence >= depuis)

    vide = cast(null(), String)
    return select(
        literal(type_).label("type"),
        model.id.label("id"),
        cast(titre, String).label("titre"),
        (cast(sous_titre, String) if sous_titre is not None else vide).label("sous_titre"),
        func.left(texte, EXTRAIT + 1).label("extrait"),
        (cast(col_ville, String) if col_ville is not None else vide).label("ville"),
        cast(date, DateTime(timezone=True)).label("date"),
        recence.label("recence"),
        score.label("score"),
    ).where(*conditions)


@router.get("/")
def rechercher(
    q: str = Query("", max_length=100),
    types: list[TypeContenu] = Query([], alias="type"),
    ville: str = Query("", max_length=100),
    periode: Optional[Literal["semaine", "mois", "annee"]] = None,
    tri: Literal["pertinence", "recent"] = "pertinence",
    skip: int = Query(0, ge=0, le=1000),
    limit: int = Query(20, ge=1, le=50),
    db: Session = Depends(get_db),
    _rl: None = rate_limiter(60, 60, "recherche"),
):
    """`par_type` compte tous les types, même non cochés, pour afficher les nombres à côté des filtres."""
    q, ville = q.replace("\x00", " "), ville.replace("\x00", " ")
    mots = list(dict.fromkeys(normaliser(q).split()))[:MAX_MOTS]
    ville_n = normaliser(ville).strip()
    if len("".join(mots)) < 2 and not ville_n:
        raise HTTPException(status_code=422, detail="Écrivez au moins 2 lettres")

    depuis = datetime.now(timezone.utc) - timedelta(days=PERIODES[periode]) if periode else None
    selects = [
        s for type_, source in _sources().items()
        if (s := _select(type_, source, mots, ville_n, depuis)) is not None
    ]
    resultats = union_all(*selects).subquery()

    par_type = {t: n for t, n in db.execute(
        select(resultats.c.type, func.count()).group_by(resultats.c.type)
    )}
    page = select(resultats)
    if types:
        page = page.where(resultats.c.type.in_(types))
    ordre = [resultats.c.recence.desc().nulls_last(), resultats.c.type, resultats.c.id]
    if tri == "pertinence":
        ordre.insert(0, resultats.c.score.desc())

    items = []
    for r in db.execute(page.order_by(*ordre).offset(skip).limit(limit)):
        extrait = " ".join((r.extrait or "").split())
        items.append({
            "type": r.type,
            "id": r.id,
            "titre": r.titre,
            "sous_titre": r.sous_titre,
            "extrait": extrait[:EXTRAIT].rstrip() + "…" if len(r.extrait or "") > EXTRAIT else extrait,
            "ville": r.ville,
            "date": r.date.isoformat() if r.date else None,
        })
    return {
        "total": sum(n for t, n in par_type.items() if not types or t in types),
        "par_type": par_type,
        "items": items,
    }
