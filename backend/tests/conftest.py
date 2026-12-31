"""
Configuration des tests : base PostgreSQL de test isolée + client FastAPI.

Chaque test tourne dans une transaction annulée à la fin (base propre entre tests).
Les variables d'environnement de test sont fixées avant tout import de l'app.
"""
import os

os.environ.setdefault("SECRET_KEY", "test_secret_key_for_local_only_0123456789abcdef0123456789abcdef")
os.environ.setdefault("ALGORITHM", "HS256")
os.environ.setdefault("EMAIL_VERIFICATION_REQUIRED", "false")
os.environ.setdefault("DEBUG", "false")
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")
os.environ.setdefault(
    "DATABASE_URL", "postgresql://niofar:niofar@localhost:5432/niofar_test"
)

import pytest
from fastapi.testclient import TestClient

import database
import models  # noqa: F401 (enregistre les modèles)
import main
from core.security import hash_password
from core import rate_limit


@pytest.fixture(scope="session", autouse=True)
def _create_schema():
    database.Base.metadata.drop_all(bind=database.engine)
    database.Base.metadata.create_all(bind=database.engine)
    yield
    database.Base.metadata.drop_all(bind=database.engine)


@pytest.fixture(autouse=True)
def _clean_tables():
    """Table rase entre chaque test."""
    rate_limit.reset()
    yield
    conn = database.engine.connect()
    trans = conn.begin()
    for table in reversed(database.Base.metadata.sorted_tables):
        conn.execute(table.delete())
    trans.commit()
    conn.close()


@pytest.fixture
def db():
    s = database.SessionLocal()
    try:
        yield s
    finally:
        s.close()


@pytest.fixture
def client():
    return TestClient(main.app)


# ── Fabriques d'utilisateurs ───────────────────────────────────────────
from models.user import User, UserRole


def _make_user(db, email, role=UserRole.user, password="Password123", **kw):
    u = User(
        nom=kw.get("nom", "Nom"),
        prenom=kw.get("prenom", "Prenom"),
        email=email,
        mot_de_passe=hash_password(password),
        role=role,
        est_actif=kw.get("est_actif", True),
        email_verified=True,
        is_verified=kw.get("is_verified", role in (UserRole.expert, UserRole.admin)),
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


@pytest.fixture
def make_user(db):
    def _factory(email, role=UserRole.user, password="Password123", **kw):
        return _make_user(db, email, role, password, **kw)
    return _factory


def _login(client, email, password="Password123"):
    r = client.post("/api/auth/login", json={"email": email, "mot_de_passe": password})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


@pytest.fixture
def auth_header(client):
    def _factory(email, password="Password123"):
        return {"Authorization": f"Bearer {_login(client, email, password)}"}
    return _factory
