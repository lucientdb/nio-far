"""
Router pour l'upload de fichiers.
- POST /api/uploads/avatar → remplace l'avatar de l'utilisateur connecté
- POST /api/uploads/article → image d'illustration d'un article (comptes éditeurs)

Si CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET sont définis,
les images sont envoyées sur Cloudinary (indispensable sur un hébergeur dont le
disque est effacé à chaque redémarrage, comme Render gratuit). Sinon elles sont
stockées localement dans backend/static/avatars.
"""
import hashlib
import os
import time
import uuid
from pathlib import Path

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session
from sqlalchemy.sql import func

from core.deps import get_current_user
from core.permissions import require_roles
from core.publication import EDITOR_ROLES
from core.rate_limit import rate_limiter
from database import get_db
from models import User

router = APIRouter()

# Dossier racine des fichiers statiques (relatif à main.py)
STATIC_DIR = Path(__file__).parent.parent / "static"
AVATAR_DIR = STATIC_DIR / "avatars"
ARTICLE_DIR = STATIC_DIR / "articles"

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
IMAGE_EXTENSIONS = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif"}

MAX_AVATAR_SIZE = 5 * 1024 * 1024       # 5 MB


def _sniff_image_type(content: bytes) -> str | None:
    """Déduit le vrai type d'image à partir des octets de signature (magic bytes).

    Le Content-Type envoyé par le client n'est pas fiable : on vérifie que le
    contenu réel est bien une image des formats autorisés (défense en profondeur
    contre les fichiers polyglotes / renommés)."""
    if content[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if content[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if content[:6] in (b"GIF87a", b"GIF89a"):
        return "image/gif"
    if content[:4] == b"RIFF" and content[8:12] == b"WEBP":
        return "image/webp"
    return None


def _cloudinary_config() -> tuple[str, str, str] | None:
    cloud = os.getenv("CLOUDINARY_CLOUD_NAME", "").strip()
    key = os.getenv("CLOUDINARY_API_KEY", "").strip()
    secret = os.getenv("CLOUDINARY_API_SECRET", "").strip()
    if cloud and key and secret and not cloud.startswith("ton_"):
        return cloud, key, secret
    return None


def _upload_to_cloudinary(content: bytes, filename: str, folder: str) -> str:
    cloud, key, secret = _cloudinary_config()
    timestamp = str(int(time.time()))
    to_sign = f"folder={folder}&timestamp={timestamp}{secret}"
    # SHA-1 imposé par le schéma de signature de l'API Cloudinary (pas un choix de
    # sécurité de notre part) : usedforsecurity=False documente l'intention.
    signature = hashlib.sha1(to_sign.encode("utf-8"), usedforsecurity=False).hexdigest()
    try:
        with httpx.Client(timeout=60.0) as client:
            resp = client.post(
                f"https://api.cloudinary.com/v1_1/{cloud}/image/upload",
                data={"api_key": key, "timestamp": timestamp, "folder": folder, "signature": signature},
                files={"file": (filename, content)},
            )
    except httpx.RequestError as exc:
        raise HTTPException(status_code=502, detail="Impossible de contacter le service d'images.") from exc
    if resp.status_code >= 400:
        raise HTTPException(status_code=502, detail="Échec de l'envoi de l'image.")
    return resp.json()["secure_url"]


def _save_file(upload: UploadFile, dest_dir: Path, max_size: int, allowed_types: set) -> str:
    """Enregistre un fichier uploadé et retourne son URL (Cloudinary ou /static/...)."""
    if upload.content_type not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Type de fichier non autorisé : {upload.content_type}",
        )

    content = upload.file.read()
    if len(content) > max_size:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"Fichier trop volumineux (max {max_size // 1024 // 1024} MB)",
        )

    # Le contenu réel doit correspondre à une vraie image (pas seulement l'en-tête déclaré)
    sniffed = _sniff_image_type(content)
    if sniffed is None or sniffed not in allowed_types:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Le fichier n'est pas une image valide.",
        )

    # L'extension vient du contenu vérifié, jamais du nom envoyé : une « image » nommée
    # x.html serait sinon servie comme une page web depuis /static.
    filename = f"{uuid.uuid4().hex}{IMAGE_EXTENSIONS[sniffed]}"

    if _cloudinary_config():
        return _upload_to_cloudinary(content, filename, folder=f"nio-far/{dest_dir.name}")

    try:
        dest_dir.mkdir(parents=True, exist_ok=True)
        (dest_dir / filename).write_bytes(content)
    except OSError as exc:
        raise HTTPException(
            status_code=503,
            detail="Envoi de photo indisponible : configurez Cloudinary (CLOUDINARY_*) sur le serveur.",
        ) from exc

    # Retourner l'URL publique relative
    return f"/static/{dest_dir.name}/{filename}"


@router.post("/avatar")
def upload_avatar(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Remplace l'avatar de l'utilisateur connecté.
    Accepte JPEG, PNG, WEBP, GIF. Max 5 MB.
    Retourne { avatar_url: "..." }
    """
    url = _save_file(file, AVATAR_DIR, MAX_AVATAR_SIZE, ALLOWED_IMAGE_TYPES)

    # Supprimer l'ancien avatar local si existant
    if current_user.avatar_url and current_user.avatar_url.startswith("/static/avatars/"):
        old = STATIC_DIR / current_user.avatar_url.removeprefix("/static/")
        if old.exists():
            old.unlink(missing_ok=True)

    current_user.avatar_url = url
    db.commit()
    db.refresh(current_user)
    return {"avatar_url": url, "message": "Avatar mis à jour"}


@router.post("/article")
def upload_article_image(
    file: UploadFile = File(...),
    current_user: User = Depends(require_roles(*EDITOR_ROLES)),
    _rl: None = rate_limiter(30, 3600, "upload_article"),
):
    """Image d'illustration d'un article. JPEG, PNG, WEBP ou GIF, 5 MB maximum."""
    return {"image_url": _save_file(file, ARTICLE_DIR, MAX_AVATAR_SIZE, ALLOWED_IMAGE_TYPES)}
