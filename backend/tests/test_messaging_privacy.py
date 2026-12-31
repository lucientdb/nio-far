"""Tests sécurité : messagerie (autorisation, validation, confidentialité) et
protection des données personnelles sur les profils publics."""

from models.user import UserRole


# ── Messagerie : autorisation et confidentialité ───────────────────────

def test_envoi_et_reception_message(client, make_user, auth_header):
    alice = make_user("alice-msg@example.com")
    bob = make_user("bob-msg@example.com")

    r = client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "Bonjour Bob"},
        headers=auth_header("alice-msg@example.com"),
    )
    assert r.status_code == 200, r.text

    # Bob voit le message dans sa boîte de réception.
    r = client.get("/api/messages/me", headers=auth_header("bob-msg@example.com"))
    assert r.status_code == 200
    contenus = [m["contenu"] for m in r.json()]
    assert "Bonjour Bob" in contenus


def test_message_ne_fuit_pas_vers_un_tiers(client, make_user, auth_header):
    alice = make_user("alice-leak@example.com")
    bob = make_user("bob-leak@example.com")
    eve = make_user("eve-leak@example.com")

    client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "Secret pour Bob"},
        headers=auth_header("alice-leak@example.com"),
    )

    # Eve, tierce partie, ne doit jamais voir ce message.
    r = client.get("/api/messages/me", headers=auth_header("eve-leak@example.com"))
    assert r.status_code == 200
    assert all("Secret pour Bob" != m["contenu"] for m in r.json())


def test_message_sans_auth_refuse(client, make_user):
    bob = make_user("bob-noauth@example.com")
    r = client.post("/api/messages/send", json={"receiver_id": bob.id, "contenu": "x"})
    assert r.status_code in (401, 403)


def test_marquer_lu_reserve_au_destinataire(client, make_user, auth_header):
    alice = make_user("alice-read@example.com")
    bob = make_user("bob-read@example.com")
    eve = make_user("eve-read@example.com")

    r = client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "msg"},
        headers=auth_header("alice-read@example.com"),
    )
    mid = r.json()["message_id"]

    # Eve ne peut pas marquer comme lu le message de Bob.
    r = client.put(f"/api/messages/{mid}/read", headers=auth_header("eve-read@example.com"))
    assert r.status_code == 404


def test_message_ne_contient_pas_donnees_sensibles(client, make_user, auth_header, db):
    alice = make_user("alice-brief@example.com")
    bob = make_user("bob-brief@example.com")
    # On place des données sensibles sur l'expéditeur.
    alice.type_handicap = "déficience visuelle"
    alice.contact = "0600000000"
    db.commit()

    client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "coucou"},
        headers=auth_header("alice-brief@example.com"),
    )
    r = client.get("/api/messages/me", headers=auth_header("bob-brief@example.com"))
    sender = r.json()[0]["sender"]
    # Le résumé d'utilisateur n'expose ni email, ni handicap, ni contact.
    assert "email" not in sender
    assert "type_handicap" not in sender
    assert "contact" not in sender


# ── Messagerie : validation d'entrée ───────────────────────────────────

def test_message_vide_refuse(client, make_user, auth_header):
    bob = make_user("bob-empty@example.com")
    alice = make_user("alice-empty@example.com")
    r = client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "   "},
        headers=auth_header("alice-empty@example.com"),
    )
    assert r.status_code == 422


def test_message_trop_long_refuse(client, make_user, auth_header):
    bob = make_user("bob-long@example.com")
    alice = make_user("alice-long@example.com")
    r = client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "x" * 1001},
        headers=auth_header("alice-long@example.com"),
    )
    assert r.status_code == 422


def test_message_post_id_inexistant_refuse(client, make_user, auth_header):
    bob = make_user("bob-post@example.com")
    alice = make_user("alice-post@example.com")
    r = client.post(
        "/api/messages/send",
        json={"receiver_id": bob.id, "contenu": "ref", "post_id": 999999},
        headers=auth_header("alice-post@example.com"),
    )
    assert r.status_code == 404


def test_message_a_soi_meme_refuse(client, make_user, auth_header):
    alice = make_user("alice-self@example.com")
    r = client.post(
        "/api/messages/send",
        json={"receiver_id": alice.id, "contenu": "moi"},
        headers=auth_header("alice-self@example.com"),
    )
    assert r.status_code == 400


# ── Données personnelles : profils publics ─────────────────────────────

def test_profil_public_masque_donnees_perso(client, make_user, db):
    u = make_user("public-user@example.com")
    u.type_handicap = "déficience auditive"
    u.contact = "0611223344"
    u.pro_email = "pro@boite.com"
    db.commit()

    r = client.get(f"/api/users/profile/{u.id}")
    assert r.status_code == 200
    data = r.json()
    # Données sensibles jamais exposées publiquement.
    assert data["email"] is None
    assert data["type_handicap"] is None
    assert data["pro_email"] is None
    # Contact d'un particulier : privé.
    assert data["contact"] is None


def test_profil_public_contact_visible_pour_pro(client, make_user, db):
    expert = make_user("expert-pub@example.com", role=UserRole.expert)
    expert.contact = "0700000000"
    db.commit()

    r = client.get(f"/api/users/profile/{expert.id}")
    assert r.status_code == 200
    # Le contact pro reste visible (point de contact professionnel).
    assert r.json()["contact"] == "0700000000"


def test_profil_prive_expose_ses_propres_donnees(client, make_user, auth_header, db):
    u = make_user("self-profile@example.com")
    u.type_handicap = "déficience motrice"
    db.commit()
    r = client.get("/api/users/me", headers=auth_header("self-profile@example.com"))
    assert r.status_code == 200
    data = r.json()
    # Sur son propre profil, l'utilisateur voit ses données.
    assert data["email"] == "self-profile@example.com"
    assert data["type_handicap"] == "déficience motrice"
