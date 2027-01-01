"""
Candidatures aux offres d'emploi, avec CV.

Un CV n'est lisible que par deux personnes : le candidat et l'auteur de l'offre, si
celui-ci est un recruteur vérifié. Retirer la vérification coupe l'accès aussitôt.
Les administrateurs n'y ont pas accès. Toute autre personne reçoit un 404, pour ne
pas révéler qu'une candidature existe.
"""
import os
import re
import unicodedata
from datetime import datetime, timedelta, timezone
from typing import Literal, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, Response, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from core.cv_storage import (
    CV_MEDIA_TYPES, MAX_CV_SIZE, CVIllisible, CVInvalide, chiffrer, dechiffrer, detecter_type,
)
from core.deps import get_current_user
from core.permissions import JOB_POSTER_ROLES, peut_recevoir_cv, require_roles
from core.rate_limit import rate_limiter
from database import get_db
from models import Candidature, Job, Notification, User
from models.user import UserRole
from schemas.helpers import user_brief

CV_RETENTION_DAYS = int(os.getenv("CV_RETENTION_DAYS", "180"))
MESSAGE_MAX_LENGTH = 2000


def _no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


router = APIRouter(dependencies=[Depends(_no_store)])


class StatutUpdate(BaseModel):
    statut: Literal["vue", "retenue", "refusee"]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _purger_cv_expires(db: Session) -> None:
    """Efface les CV dont la durée de conservation est dépassée (pas de tâche planifiée :
    le ménage se fait à chaque passage sur ce routeur)."""
    db.query(Candidature).filter(
        Candidature.cv_expire_le < _now(), Candidature.cv_chiffre.isnot(None)
    ).update({"cv_chiffre": None}, synchronize_session=False)
    db.commit()


def _to_dict(c: Candidature, avec_candidat: bool) -> dict:
    data = {
        "id": c.id,
        "offre": {"id": c.job.id, "titre": c.job.titre, "entreprise": c.job.entreprise},
        "message": c.message,
        "statut": c.statut,
        "cv_type": c.cv_type,
        "cv_disponible": c.cv_expire_le > _now(),
        "cv_expire_le": c.cv_expire_le.isoformat(),
        "cv_consulte_le": c.cv_consulte_le.isoformat() if c.cv_consulte_le else None,
        "cree_le": c.cree_le.isoformat(),
    }
    if avec_candidat:
        # user_brief n'expose ni email, ni contact, ni type de handicap
        data["candidat"] = user_brief(c.candidat)
    return data


def _get_visible(db: Session, candidature_id: int, user: User) -> Candidature:
    c = (
        db.query(Candidature)
        .options(joinedload(Candidature.job), joinedload(Candidature.candidat))
        .filter(Candidature.id == candidature_id)
        .first()
    )
    if not c or not (c.user_id == user.id or _est_recruteur(c, user)):
        raise HTTPException(status_code=404, detail="Candidature introuvable")
    return c


def _est_recruteur(c: Candidature, user: User) -> bool:
    return c.job.user_id == user.id and peut_recevoir_cv(user)


def _nom_fichier(c: Candidature) -> str:
    nom = unicodedata.normalize("NFKD", f"{c.candidat.prenom}_{c.candidat.nom}").encode("ascii", "ignore").decode()
    nom = re.sub(r"[^A-Za-z0-9]+", "_", nom).strip("_") or "candidat"
    return f"CV_{nom[:80]}.{c.cv_type}"


@router.post("/", status_code=status.HTTP_201_CREATED)
def postuler(
    job_id: int = Form(...),
    message: str = Form(""),
    consentement: bool = Form(False),
    cv: UploadFile = File(...),
    current_user: User = Depends(require_roles(UserRole.user, UserRole.expert)),
    db: Session = Depends(get_db),
    _rl: None = rate_limiter(10, 600, "postuler"),
):
    if not consentement:
        raise HTTPException(status_code=400, detail="Vous devez accepter que votre CV soit transmis au recruteur.")
    message = message.replace("\x00", "").strip()
    if len(message) > MESSAGE_MAX_LENGTH:
        raise HTTPException(status_code=400, detail=f"Le message ne peut pas dépasser {MESSAGE_MAX_LENGTH} caractères.")

    job = db.query(Job).options(joinedload(Job.auteur)).filter(Job.id == job_id).first()
    if not job:
        raise HTTPException(status_code=404, detail="Offre non trouvée")
    if not job.est_actif or not job.auteur.est_actif or (job.expire_le and job.expire_le < _now()):
        raise HTTPException(status_code=400, detail="Cette offre n'accepte plus de candidatures.")
    if job.user_id == current_user.id:
        raise HTTPException(status_code=400, detail="Vous êtes l'auteur de cette offre.")
    if not peut_recevoir_cv(job.auteur):
        raise HTTPException(
            status_code=403,
            detail="Ce recruteur n'est pas encore vérifié par Nio Far : il ne peut pas recevoir de CV.",
        )
    if db.query(Candidature.id).filter_by(job_id=job.id, user_id=current_user.id).first():
        raise HTTPException(status_code=409, detail="Vous avez déjà postulé à cette offre.")

    content = cv.file.read(MAX_CV_SIZE + 1)
    if len(content) > MAX_CV_SIZE:
        raise HTTPException(status_code=413, detail=f"CV trop volumineux (max {MAX_CV_SIZE // 1024 // 1024} Mo).")
    try:
        cv_type = detecter_type(content)
    except CVInvalide as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    _purger_cv_expires(db)
    now = _now()
    candidature = Candidature(
        job_id=job.id,
        user_id=current_user.id,
        message=message or None,
        cv_chiffre=chiffrer(content, job.id, current_user.id),
        cv_type=cv_type,
        cv_expire_le=now + timedelta(days=CV_RETENTION_DAYS),
        consentement_le=now,
    )
    db.add(candidature)
    db.add(Notification(
        user_id=job.user_id,
        type="candidature",
        title="Nouvelle candidature",
        content=f"{current_user.prenom} {current_user.nom} a postulé à « {job.titre[:200]} ».",
        data="/dashboard/recruteur",
    ))
    try:
        db.commit()
    except IntegrityError as exc:
        # Double envoi simultané : la contrainte d'unicité tranche
        db.rollback()
        raise HTTPException(status_code=409, detail="Vous avez déjà postulé à cette offre.") from exc
    db.refresh(candidature)
    return _to_dict(candidature, avec_candidat=False)


@router.get("/me")
def mes_candidatures(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _purger_cv_expires(db)
    rows = (
        db.query(Candidature)
        .options(joinedload(Candidature.job))
        .filter(Candidature.user_id == current_user.id)
        .order_by(Candidature.cree_le.desc())
        .all()
    )
    return [_to_dict(c, avec_candidat=False) for c in rows]


@router.get("/recues")
def candidatures_recues(
    job_id: Optional[int] = Query(None),
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    current_user: User = Depends(require_roles(*JOB_POSTER_ROLES)),
    db: Session = Depends(get_db),
):
    """Candidatures aux offres de la personne connectée (et seulement les siennes)."""
    if not peut_recevoir_cv(current_user):
        raise HTTPException(
            status_code=403,
            detail="Votre compte doit être vérifié par Nio Far avant de recevoir des candidatures.",
        )
    _purger_cv_expires(db)
    query = (
        db.query(Candidature)
        .join(Candidature.job)
        .options(contains_eager(Candidature.job), joinedload(Candidature.candidat))
        .filter(Job.user_id == current_user.id)
    )
    if job_id is not None:
        query = query.filter(Candidature.job_id == job_id)
    rows = query.order_by(Candidature.cree_le.desc(), Candidature.id.desc()).offset(skip).limit(limit).all()
    return [_to_dict(c, avec_candidat=True) for c in rows]


@router.get("/{candidature_id}/cv")
def telecharger_cv(
    candidature_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    _rl: None = rate_limiter(60, 600, "telecharger_cv"),
):
    c = _get_visible(db, candidature_id, current_user)
    if c.cv_expire_le <= _now() or c.cv_chiffre is None:
        _purger_cv_expires(db)
        raise HTTPException(status_code=410, detail="Ce CV a été supprimé : sa durée de conservation est dépassée.")
    try:
        content = dechiffrer(c.cv_chiffre, c.job_id, c.user_id)
    except CVIllisible as exc:
        raise HTTPException(status_code=503, detail="Ce CV ne peut pas être ouvert pour le moment.") from exc

    headers = {
        # Toujours téléchargé, jamais affiché dans l'origine du site
        "Content-Disposition": f'attachment; filename="{_nom_fichier(c)}"',
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
    }
    media_type = CV_MEDIA_TYPES[c.cv_type]
    if _est_recruteur(c, current_user):
        # Le candidat voit que son CV a été ouvert
        c.cv_consulte_le = c.cv_consulte_le or _now()
        if c.statut == "envoyee":
            c.statut = "vue"
        db.commit()
    return Response(content=content, media_type=media_type, headers=headers)


@router.put("/{candidature_id}/statut")
def changer_statut(
    candidature_id: int,
    data: StatutUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = _get_visible(db, candidature_id, current_user)
    if not _est_recruteur(c, current_user):
        raise HTTPException(status_code=403, detail="Seul l'auteur de l'offre peut répondre à une candidature.")
    if c.statut != data.statut:
        c.statut = data.statut
        if data.statut in ("retenue", "refusee"):
            suite = "a été retenue" if data.statut == "retenue" else "n'a pas été retenue"
            db.add(Notification(
                user_id=c.user_id,
                type="candidature",
                title="Réponse à votre candidature",
                content=f"Votre candidature à « {c.job.titre[:200]} » {suite}.",
                data="/dashboard/candidatures",
            ))
        db.commit()
    return _to_dict(c, avec_candidat=True)


@router.delete("/{candidature_id}")
def retirer_candidature(
    candidature_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Le candidat retire sa candidature : la ligne et le CV sont effacés."""
    c = _get_visible(db, candidature_id, current_user)
    if c.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Seul le candidat peut retirer sa candidature.")
    db.delete(c)
    db.commit()
    return {"message": "Candidature retirée et CV supprimé"}
