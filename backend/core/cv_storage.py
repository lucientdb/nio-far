"""
Protection des CV : contrôle du fichier reçu, chiffrement et déchiffrement.

Un CV ne passe jamais par Cloudinary ni par /static (URL publiques) : il est chiffré
(AES-256-GCM) puis rangé dans la base. Une fuite de la base seule ne révèle donc aucun CV.

Clé : CV_ENCRYPTION_KEY si elle est définie, sinon dérivée de SECRET_KEY. Changer la clé
utilisée rend illisibles les CV déjà déposés.
"""
import io
import os
import zipfile

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

# 3 Mo : Vercel refuse les requêtes et réponses de plus de 4,5 Mo.
MAX_CV_SIZE = 3 * 1024 * 1024
_MAX_DOCX_UNCOMPRESSED = 50 * 1024 * 1024
_NONCE_SIZE = 12

CV_MEDIA_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


class CVInvalide(ValueError):
    """Le fichier reçu n'est pas un CV acceptable (message affichable)."""


class CVIllisible(Exception):
    """Le CV stocké ne peut pas être déchiffré (clé changée ou donnée altérée)."""


def detecter_type(content: bytes) -> str:
    """Retourne "pdf" ou "docx" d'après le contenu réel, sinon lève CVInvalide.

    Le nom et le Content-Type envoyés par le navigateur ne sont pas pris en compte."""
    if not content:
        raise CVInvalide("Le fichier est vide.")
    if content.startswith(b"%PDF-"):
        if b"/JavaScript" in content or b"/Launch" in content:
            raise CVInvalide("Ce PDF contient des éléments actifs. Réenregistrez-le en PDF simple.")
        return "pdf"
    if content.startswith(b"PK\x03\x04"):
        try:
            with zipfile.ZipFile(io.BytesIO(content)) as archive:
                infos = archive.infolist()
        except (zipfile.BadZipFile, ValueError, NotImplementedError) as exc:
            raise CVInvalide("Le fichier Word est abîmé.") from exc
        noms = {i.filename.lower() for i in infos}
        if "word/document.xml" in noms and "[content_types].xml" in noms:
            if any(n.endswith("vbaproject.bin") for n in noms):
                raise CVInvalide("Les fichiers Word avec macros ne sont pas acceptés.")
            if sum(i.file_size for i in infos) > _MAX_DOCX_UNCOMPRESSED:
                raise CVInvalide("Le fichier Word est trop volumineux.")
            return "docx"
    raise CVInvalide("Format non accepté. Envoyez votre CV en PDF ou en Word (.docx).")


def _cle() -> bytes:
    secret = os.getenv("CV_ENCRYPTION_KEY", "").strip() or os.getenv("SECRET_KEY", "")
    if len(secret) < 16:
        raise RuntimeError("CV_ENCRYPTION_KEY doit contenir au moins 16 caractères")
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=b"nio-far/cv/v1").derive(secret.encode())


def _contexte(job_id: int, user_id: int) -> bytes:
    # Lie le CV à sa candidature : un CV recopié sur une autre ligne ne se déchiffre pas.
    return f"candidature:{job_id}:{user_id}".encode()


def chiffrer(content: bytes, job_id: int, user_id: int) -> bytes:
    nonce = os.urandom(_NONCE_SIZE)
    return nonce + AESGCM(_cle()).encrypt(nonce, content, _contexte(job_id, user_id))


def dechiffrer(blob: bytes, job_id: int, user_id: int) -> bytes:
    try:
        return AESGCM(_cle()).decrypt(blob[:_NONCE_SIZE], blob[_NONCE_SIZE:], _contexte(job_id, user_id))
    except (InvalidTag, ValueError) as exc:
        raise CVIllisible() from exc
