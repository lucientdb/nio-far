"""Tests authentification : inscription, connexion, JWT, OTP, refresh."""
import jwt
import pytest
from core.security import SECRET_KEY, ALGORITHM, create_refresh_token, create_access_token
from core import security


def test_register_and_login_flow(client):
    r = client.post("/api/auth/register", json={
        "nom": "Diop", "prenom": "Awa", "email": "awa@example.com",
        "mot_de_passe": "Password123", "profil": "personne",
    })
    assert r.status_code == 200, r.text
    # EMAIL_VERIFICATION_REQUIRED=false → tokens délivrés directement
    body = r.json()
    assert body["requires_verification"] is False
    assert body["access_token"]

    r = client.post("/api/auth/login", json={"email": "awa@example.com", "mot_de_passe": "Password123"})
    assert r.status_code == 200
    assert r.json()["token_type"] == "bearer"


def test_login_wrong_password(client, make_user):
    make_user("bob@example.com")
    r = client.post("/api/auth/login", json={"email": "bob@example.com", "mot_de_passe": "Wrong999999"})
    assert r.status_code == 401


def test_password_is_hashed_not_plaintext(db, make_user):
    u = make_user("hash@example.com", password="Password123")
    assert u.mot_de_passe != "Password123"
    assert u.mot_de_passe.startswith("$2")  # bcrypt


@pytest.mark.parametrize("pw", ["short1", "nodigitshere", "12345678", "aaaaaaaa"])
def test_weak_password_rejected_on_register(client, pw):
    r = client.post("/api/auth/register", json={
        "nom": "X", "prenom": "Y", "email": f"w_{pw}@example.com",
        "mot_de_passe": pw, "profil": "personne",
    })
    assert r.status_code == 422, r.text


def test_protected_route_requires_token(client):
    assert client.get("/api/users/me").status_code in (401, 403)


def test_invalid_token_rejected(client):
    r = client.get("/api/users/me", headers={"Authorization": "Bearer not.a.jwt"})
    assert r.status_code == 401


def test_token_signed_with_other_key_rejected(client, make_user):
    make_user("vic@example.com")
    forged = jwt.encode({"sub": "1", "type": "access"}, "attacker-key", algorithm=ALGORITHM)
    r = client.get("/api/users/me", headers={"Authorization": f"Bearer {forged}"})
    assert r.status_code == 401


def test_refresh_token_cannot_be_used_as_access_token(client, db, make_user):
    u = make_user("ref@example.com")
    refresh = create_refresh_token({"sub": str(u.id)})
    r = client.get("/api/users/me", headers={"Authorization": f"Bearer {refresh}"})
    assert r.status_code == 401, "un refresh token ne doit pas authentifier une requête d'API"


def test_access_token_works_on_protected_route(client, db, make_user):
    u = make_user("acc@example.com")
    access = create_access_token({"sub": str(u.id)})
    r = client.get("/api/users/me", headers={"Authorization": f"Bearer {access}"})
    assert r.status_code == 200


def test_refresh_endpoint_rotates_token(client, db, make_user):
    u = make_user("rot@example.com")
    refresh = create_refresh_token({"sub": str(u.id)})
    r = client.post("/api/auth/refresh", json={"refresh_token": refresh})
    assert r.status_code == 200
    assert r.json()["access_token"]


def test_disabled_account_cannot_login(client, make_user):
    make_user("off@example.com", est_actif=False)
    r = client.post("/api/auth/login", json={"email": "off@example.com", "mot_de_passe": "Password123"})
    assert r.status_code == 403


def test_register_does_not_leak_internal_errors(client, monkeypatch):
    # Force une exception inattendue dans le handler et vérifie qu'aucun détail ne fuit
    import routers.auth as auth_mod
    def boom(*a, **k):
        raise RuntimeError("secret interne: table users colonne X")
    monkeypatch.setattr(auth_mod, "hash_password", boom)
    r = client.post("/api/auth/register", json={
        "nom": "A", "prenom": "B", "email": "leak@example.com",
        "mot_de_passe": "Password123", "profil": "personne",
    })
    assert r.status_code == 500
    assert "secret interne" not in r.text
    assert "table users" not in r.text
