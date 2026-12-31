"""Tests fuite de données, injection SQL, et sérialisation."""
from models.user import UserRole


def test_public_profile_hides_email(client, make_user):
    u = make_user("priv@example.com")
    r = client.get(f"/api/users/profile/{u.id}")
    assert r.status_code == 200
    body = r.json()
    assert body["email"] is None, "le profil public ne doit jamais exposer l'email"
    assert body.get("type_handicap") is None, "donnée de santé jamais publique"


def test_own_profile_shows_email(client, make_user, auth_header):
    make_user("me@example.com")
    r = client.get("/api/users/me", headers=auth_header("me@example.com"))
    assert r.status_code == 200
    assert r.json()["email"] == "me@example.com"


def test_admin_user_list_is_not_public(client):
    assert client.get("/api/admin/users").status_code in (401, 403)


def test_sql_injection_in_search_is_neutralised(client, db, make_user, auth_header):
    make_user("searcher@example.com")
    # Les tables existent toujours après une charge d'injection classique
    payload = "'; DROP TABLE users; --"
    r = client.get(f"/api/users/search?q={payload}", headers=auth_header("searcher@example.com"))
    assert r.status_code == 200
    # La table users répond encore
    assert client.post("/api/auth/login",
                       json={"email": "searcher@example.com", "mot_de_passe": "Password123"}).status_code == 200


def test_search_requires_auth(client):
    assert client.get("/api/users/search?q=a").status_code in (401, 403)


def test_login_does_not_reveal_whether_email_exists(client, make_user):
    make_user("known@example.com")
    r_known = client.post("/api/auth/login", json={"email": "known@example.com", "mot_de_passe": "Wrong999999"})
    r_unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "mot_de_passe": "Wrong999999"})
    assert r_known.status_code == r_unknown.status_code == 401
    assert r_known.json()["detail"] == r_unknown.json()["detail"]
