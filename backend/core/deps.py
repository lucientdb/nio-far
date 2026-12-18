from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from jose import JWTError

from database import get_db
from models import User
from models.user import UserRole
from core.security import decode_token

security = HTTPBearer()


def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security),
    db: Session = Depends(get_db),
) -> User:
    try:
        payload = decode_token(credentials.credentials)
        user_id = int(payload.get("sub"))

        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Utilisateur non trouvé",
            )

        if not user.est_actif:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Ce compte a été désactivé",
            )

        return user

    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token invalide ou expiré",
        )
    except (ValueError, TypeError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token malformé",
        )


def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Depends(HTTPBearer(auto_error=False)),
    db: Session = Depends(get_db),
) -> User | None:
    if not credentials:
        return None
    try:
        return get_current_user(credentials, db)
    except HTTPException:
        return None


ORGANISATION_ROLES = {UserRole.entreprise, UserRole.ong}
MODERATION_ROLES = {UserRole.expert, UserRole.admin}


def require_expert(current_user: User = Depends(get_current_user)) -> User:
    """Nécessite un expert certifié ou un admin"""
    if current_user.role == UserRole.admin:
        return current_user
    if current_user.role == UserRole.expert and current_user.is_verified:
        return current_user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès réservé aux experts vérifiés"
    )


def require_organisation(current_user: User = Depends(get_current_user)) -> User:
    """Nécessite une organisation (entreprise / ONG) certifiée ou un admin"""
    if current_user.role == UserRole.admin:
        return current_user
    if current_user.role in ORGANISATION_ROLES and current_user.is_verified:
        return current_user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès réservé aux organisations vérifiées"
    )


def require_moderateur(current_user: User = Depends(get_current_user)) -> User:
    """Nécessite un expert (modérateur) ou un admin"""
    if current_user.role in MODERATION_ROLES:
        return current_user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès réservé aux modérateurs et administrateurs"
    )


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    """Nécessite un administrateur"""
    if current_user.role == UserRole.admin:
        return current_user
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Accès réservé aux administrateurs"
    )


def is_owner_or_modo(owner_id: int, current_user: User) -> bool:
    """Vérifie si l'utilisateur est le propriétaire ou un modérateur/admin"""
    return current_user.id == owner_id or current_user.role in MODERATION_ROLES


def is_owner_or_admin(owner_id: int, current_user: User) -> bool:
    """Vérifie si l'utilisateur est le propriétaire ou un admin"""
    return current_user.id == owner_id or current_user.role == UserRole.admin
