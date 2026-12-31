from datetime import datetime, timedelta

import jwt
from jwt import PyJWTError
from passlib.context import CryptContext
from dotenv import load_dotenv
import os

load_dotenv()

# JWTError conservé comme alias pour compatibilité avec le reste du code
# (migration de python-jose, non maintenu, vers PyJWT).
JWTError = PyJWTError

SECRET_KEY = os.getenv("SECRET_KEY")
ALGORITHM = os.getenv("ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", 60))
REFRESH_TOKEN_EXPIRE_DAYS = int(os.getenv("REFRESH_TOKEN_EXPIRE_DAYS", 7))

# Sans clé secrète, les JWT seraient signés avec None/"" et donc forgeables :
# on refuse de démarrer plutôt que de tourner avec une signature non sûre.
if not SECRET_KEY or len(SECRET_KEY) < 16:
    raise RuntimeError(
        "SECRET_KEY manquante ou trop courte. Définissez une valeur longue et "
        'aléatoire : python -c "import secrets; print(secrets.token_hex(32))"'
    )

# Contexte de hashage : passlib utilise bcrypt, l'algorithme le plus sûr pour les mots de passe
# "deprecated='auto'" met à jour automatiquement les vieux hashs si nécessaire
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


MIN_PASSWORD_LENGTH = 8


def validate_password_strength(password: str) -> str:
    """
    Vérifie qu'un mot de passe respecte les règles minimales côté serveur
    (le navigateur peut être contourné). Retourne le mot de passe si valide,
    sinon lève ValueError avec un message explicite.
    Règles : au moins 8 caractères, une lettre et un chiffre.
    """
    if password is None or len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(
            f"Le mot de passe doit contenir au moins {MIN_PASSWORD_LENGTH} caractères."
        )
    if len(password) > 128:
        raise ValueError("Le mot de passe est trop long (128 caractères maximum).")
    if not any(c.isalpha() for c in password):
        raise ValueError("Le mot de passe doit contenir au moins une lettre.")
    if not any(c.isdigit() for c in password):
        raise ValueError("Le mot de passe doit contenir au moins un chiffre.")
    return password


def hash_password(password: str) -> str:
    """Transforme un mot de passe en clair en hash sécurisé pour la BDD"""
    return pwd_context.hash(password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Vérifie si un mot de passe correspond au hash stocké en BDD"""
    return pwd_context.verify(plain_password, hashed_password)


def create_access_token(data: dict) -> str:
    """
    Crée un token JWT d'accès signé.
    data doit contenir au minimum {"sub": "id_utilisateur"}.
    Le token expire après ACCESS_TOKEN_EXPIRE_MINUTES minutes et porte
    explicitement type="access" (un refresh token ne peut donc pas servir
    de token d'accès).
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire, "type": "access"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def create_refresh_token(data: dict) -> str:
    """
    Crée un refresh token JWT avec une durée de vie plus longue.
    Utilisé pour obtenir de nouveaux access tokens sans se reconnecter.
    """
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(days=REFRESH_TOKEN_EXPIRE_DAYS)
    to_encode.update({"exp": expire, "type": "refresh"})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def decode_token(token: str) -> dict:
    """
    Décode et vérifie un token JWT.
    Lève une PyJWTError si le token est invalide ou expiré.
    L'expiration (exp) est vérifiée automatiquement par PyJWT.
    """
    return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])


def verify_access_token(token: str) -> dict:
    """
    Vérifie un token d'accès et rejette un refresh token présenté à sa place.
    Les anciens tokens (sans champ "type") restent acceptés par compatibilité.
    """
    payload = decode_token(token)
    if payload.get("type") == "refresh":
        raise JWTError("Un refresh token ne peut pas servir de token d'accès")
    return payload


def verify_refresh_token(token: str) -> dict:
    """
    Vérifie spécifiquement un refresh token.
    S'assure que c'est bien un refresh token et pas un access token.
    """
    payload = decode_token(token)
    if payload.get("type") != "refresh":
        raise JWTError("Token n'est pas un refresh token")
    return payload
