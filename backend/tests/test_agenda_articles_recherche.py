"""Agenda, articles et recherche avancée : droits, validation, visibilité, pertinence."""
from datetime import datetime, timedelta, timezone

import pytest

from models import AnnuaireService, Article, Evenement, Expert, Forum, Job, Notification, Post, Ressource
from models.user import UserRole

NOW = datetime.now(timezone.utc)


def _event(**kw):
    debut = kw.pop("debut", NOW + timedelta(days=5))
    return {
        "titre": "Atelier langue des signes", "description": "Initiation ouverte à tous les publics.",
        "categorie": "atelier", "debut": debut.isoformat(), "fin": (debut + timedelta(hours=2)).isoformat(),
        "lieu": "Centre culturel", "ville": "Thiès", "organisateur": "Association Test",
        "accessibilite": ["lsf", "fauteuil"], **kw,
    }


def _article(**kw):
    return {
        "titre": "Obtenir la carte d'égalité des chances", "resume": "Les étapes de la demande.",
        "contenu": "Voici les étapes détaillées de la demande, pièce par pièce, pour ne rien oublier.",
        "categorie": "droits", **kw,
    }


CAS = [("/api/evenements", _event), ("/api/articles", _article)]


@pytest.fixture
def admin(make_user, auth_header):
    make_user("adm@example.com", role=UserRole.admin)
    return auth_header("adm@example.com")


@pytest.fixture
def ong(make_user, auth_header):
    make_user("ong@example.com", role=UserRole.ong)
    return auth_header("ong@example.com")


# ── Droits et validation ────────────────────────────────────────────────
@pytest.mark.parametrize("base,payload", CAS)
def test_membre_et_anonyme_ne_publient_pas(client, make_user, auth_header, base, payload):
    make_user("m@example.com")
    assert client.post(f"{base}/", json=payload()).status_code in (401, 403)
    assert client.post(f"{base}/", json=payload(), headers=auth_header("m@example.com")).status_code == 403


@pytest.mark.parametrize("base,payload", CAS)
def test_circuit_de_validation(client, db, admin, ong, base, payload):
    r = client.post(f"{base}/", json=payload(), headers=ong)
    assert r.status_code == 201, r.text
    item = r.json()
    url = f"{base}/{item['id']}"
    assert item["statut"] == "en_attente"
    # Invisible au public, visible pour son auteur ; l'admin est prévenu
    assert client.get(f"{base}/").json()["total"] == 0
    assert client.get(url).status_code == 404
    assert client.get(url, headers=ong).status_code == 200
    assert db.query(Notification).filter(Notification.title.contains("à valider")).count() == 1
    # L'auteur ne peut pas se valider lui-même
    assert client.put(f"{url}/statut", json={"statut": "publie"}, headers=ong).status_code == 403

    assert client.put(f"{url}/statut", json={"statut": "publie"}, headers=admin).status_code == 200
    assert client.get(f"{base}/").json()["total"] == 1
    assert client.get(url).status_code == 200
    # Une modification par l'auteur repasse en validation
    r = client.put(url, json=payload(titre="Titre changé"), headers=ong)
    assert r.json()["statut"] == "en_attente"
    assert client.get(url).status_code == 404


@pytest.mark.parametrize("base,payload", CAS)
def test_admin_publie_directement(client, admin, base, payload):
    assert client.post(f"{base}/", json=payload(), headers=admin).json()["statut"] == "publie"
    assert client.get(f"{base}/").json()["total"] == 1


@pytest.mark.parametrize("base,payload", CAS)
def test_un_tiers_ne_modifie_ni_ne_supprime(client, admin, make_user, auth_header, base, payload):
    item = client.post(f"{base}/", json=payload(), headers=admin).json()
    make_user("autre@example.com", role=UserRole.expert)
    h = auth_header("autre@example.com")
    assert client.put(f"{base}/{item['id']}", json=payload(), headers=h).status_code == 403
    assert client.delete(f"{base}/{item['id']}", headers=h).status_code == 403
    assert client.get(f"{base}/me", headers=h).json() == []
    assert client.delete(f"{base}/{item['id']}", headers=admin).status_code == 200


def test_reponse_publique_sans_donnee_personnelle(client, admin):
    for base, payload in CAS:
        item = client.post(f"{base}/", json=payload(), headers=admin).json()
        texte = client.get(f"{base}/{item['id']}").text
        assert "adm@example.com" not in texte and "email" not in texte


# ── Agenda ──────────────────────────────────────────────────────────────
@pytest.mark.parametrize("champs", [
    {"lien": "javascript:alert(1)"},
    {"lien": "https://"},
    {"categorie": "inconnue"},
    {"accessibilite": ["n'importe quoi"]},
    {"fin": (NOW - timedelta(days=1)).isoformat()},
    {"ville": "", "en_ligne": False},
    {"titre": "   "},
])
def test_evenement_invalide_refuse(client, admin, champs):
    assert client.post("/api/evenements/", json=_event(**champs), headers=admin).status_code == 422


def test_filtres_agenda(client, admin):
    def creer(**kw):
        r = client.post("/api/evenements/", json=_event(**kw), headers=admin)
        assert r.status_code == 201, r.text
        return r.json()["id"]

    futur = creer()
    passe = creer(debut=NOW - timedelta(days=5))
    en_cours = creer(debut=NOW - timedelta(hours=1), ville="", en_ligne=True, gratuit=False, accessibilite=[])

    def ids(**params):
        return [e["id"] for e in client.get("/api/evenements/", params=params).json()["items"]]

    assert ids() == [en_cours, futur]
    assert ids(periode="passes") == [passe]
    assert ids(en_ligne=True) == [en_cours]
    assert ids(gratuit=True) == [futur]
    assert ids(ville="thiès") == [futur]
    assert ids(accessibilite="lsf") == [futur]
    assert ids(periode="tous", du=(NOW - timedelta(days=6)).isoformat(),
               au=(NOW - timedelta(days=4)).isoformat()) == [passe]
    assert client.get("/api/evenements/villes").json() == ["Thiès"]


def test_heure_sans_fuseau_est_celle_de_dakar(client, admin):
    r = client.post("/api/evenements/", headers=admin, json=_event(
        debut=NOW, **{"fin": "2030-05-01T12:00"}) | {"debut": "2030-05-01T10:00"})
    assert datetime.fromisoformat(r.json()["debut"]).astimezone(timezone.utc).hour == 10


def test_ics(client, admin, ong):
    e = client.post("/api/evenements/", headers=admin, json=_event(
        titre="Forum; emploi, inclusion", description="Ligne 1\r\nBEGIN:VEVENT\n" + "é" * 200)).json()
    r = client.get(f"/api/evenements/{e['id']}/calendrier.ics")
    assert r.headers["content-type"].startswith("text/calendar")
    assert "SUMMARY:Forum\\; emploi\\, inclusion" in r.text
    # Pas d'injection de lignes, et lignes de 75 octets au plus
    lignes = r.text.split("\r\n")
    assert lignes.count("BEGIN:VEVENT") == 1
    assert all(len(ligne.encode()) <= 75 and "\n" not in ligne for ligne in lignes)
    attente = client.post("/api/evenements/", json=_event(), headers=ong).json()
    assert client.get(f"/api/evenements/{attente['id']}/calendrier.ics").status_code == 404


# ── Articles ────────────────────────────────────────────────────────────
@pytest.mark.parametrize("champs", [
    {"image_url": "https://pisteur.example/x.png", "image_alt": "x"},
    {"image_url": "javascript:alert(1)", "image_alt": "x"},
    {"image_url": "https://res.cloudinary.com/demo/a.png"},  # sans description
    {"contenu": "court"},
])
def test_article_invalide_refuse(client, admin, champs):
    assert client.post("/api/articles/", json=_article(**champs), headers=admin).status_code == 422


def test_liste_articles_filtre_et_exclut(client, admin):
    a = client.post("/api/articles/", json=_article(), headers=admin).json()["id"]
    b = client.post("/api/articles/", json=_article(categorie="sante"), headers=admin).json()["id"]
    liste = client.get("/api/articles/").json()
    assert [i["id"] for i in liste["items"]] == [b, a]
    assert "contenu" not in liste["items"][0]
    assert client.get("/api/articles/", params={"categorie": "droits"}).json()["total"] == 1
    assert [i["id"] for i in client.get("/api/articles/", params={"exclure": b}).json()["items"]] == [a]


def test_image_article(client, admin, make_user, auth_header, tmp_path, monkeypatch):
    from routers import uploads
    monkeypatch.setattr(uploads, "ARTICLE_DIR", tmp_path / "articles")
    monkeypatch.setattr(uploads, "_cloudinary_config", lambda: None)
    piege = {"file": ("page.html", b"GIF89a<script>alert(1)</script>", "image/gif")}
    r = client.post("/api/uploads/article", files=piege, headers=admin)
    assert r.status_code == 200 and r.json()["image_url"].endswith(".gif")
    article = _article(image_url=r.json()["image_url"], image_alt="Une illustration")
    assert client.post("/api/articles/", json=article, headers=admin).status_code == 201
    make_user("m2@example.com")
    assert client.post("/api/uploads/article", files=piege, headers=auth_header("m2@example.com")).status_code == 403


# ── Recherche ───────────────────────────────────────────────────────────
@pytest.fixture
def contenus(db, make_user):
    u = make_user("secret.perso@example.com", role=UserRole.admin, nom="Zoumarou", prenom="Bintou")
    forum = Forum(titre="Forum", createur_id=u.id)
    cache = Forum(titre="Fermé", createur_id=u.id, est_actif=False)
    db.add_all([forum, cache])
    db.flush()
    art = dict(resume="r", categorie="sante", user_id=u.id, publie_le=NOW)
    db.add_all([
        Article(titre="Santé et rééducation", contenu="Texte", statut="publie", **art),
        Article(titre="Autre sujet", contenu="La rééducation à domicile", statut="publie", **art),
        Article(titre="Rééducation cachée", contenu="x", statut="en_attente", **art),
        Job(titre="Kiné rééducation", entreprise="Clinique", description="Poste", lieu="Dakar", user_id=u.id),
        Job(titre="Rééducation expirée", entreprise="C", description="P", user_id=u.id, expire_le=NOW - timedelta(days=1)),
        Job(titre="Rééducation inactive", entreprise="C", description="P", user_id=u.id, est_actif=False),
        Post(titre="Rééducation : vos avis", contenu="?", est_publie=True, user_id=u.id, forum_id=forum.id),
        Post(titre="Rééducation en attente", contenu="?", est_publie=False, user_id=u.id, forum_id=forum.id),
        Post(titre="Rééducation forum fermé", contenu="?", est_publie=True, user_id=u.id, forum_id=cache.id),
        Expert(nom="Dr Fall", specialite="Rééducation", ville="Dakar", email="fall@example.com", telephone="770000000"),
        AnnuaireService(nom="Centre 100% inclusif", categorie="sante", description="Accueil", villes="Dakar, Thiès"),
        Ressource(titre="Vieux guide rééducation", description="d", categorie="sante", cree_le=NOW - timedelta(days=90)),
        Evenement(titre="Journée rééducation", description="d", categorie="sante", debut=NOW + timedelta(days=60),
                  fin=NOW + timedelta(days=60), ville="Dakar", organisateur="O", statut="publie", user_id=u.id),
    ])
    db.commit()


def _chercher(client, **params):
    r = client.get("/api/recherche/", params=params)
    assert r.status_code == 200, r.text
    return r.json()


def test_recherche_ignore_accents_et_contenus_caches(client, contenus):
    r = _chercher(client, q="REEDUCATION")
    assert r["par_type"] == {"article": 2, "emploi": 1, "discussion": 1, "expert": 1, "guide": 1, "evenement": 1}
    assert r["total"] == 7
    assert not {"Rééducation cachée", "Rééducation expirée", "Rééducation forum fermé"} & {i["titre"] for i in r["items"]}
    # Trouvé dans le titre d'abord, dans le texte ensuite
    titres = [i["titre"] for i in r["items"]]
    assert titres.index("Santé et rééducation") < titres.index("Autre sujet")


def test_recherche_tous_les_mots_et_filtres(client, contenus):
    assert _chercher(client, q="santé rééducation")["par_type"]["article"] == 2
    assert _chercher(client, q="rééducation introuvable")["total"] == 0
    r = _chercher(client, q="reeducation", type=["emploi", "expert"])
    assert {i["type"] for i in r["items"]} == {"emploi", "expert"} and r["total"] == 2
    assert r["par_type"]["article"] == 2  # les autres nombres restent affichés
    r = _chercher(client, ville="dakar")
    assert set(r["par_type"]) == {"emploi", "expert", "service", "evenement"}
    assert "guide" not in _chercher(client, q="reeducation", periode="mois")["par_type"]
    premier, second = (_chercher(client, q="reeducation", limit=3, skip=s)["items"] for s in (0, 3))
    assert not {(i["type"], i["id"]) for i in premier} & {(i["type"], i["id"]) for i in second}


def test_recherche_caracteres_speciaux(client, contenus):
    assert _chercher(client, q="100%")["total"] == 1
    assert _chercher(client, q="%%")["total"] == 0
    assert _chercher(client, q="__")["total"] == 0
    assert _chercher(client, q="' OR 1=1 --")["total"] == 0
    assert _chercher(client, q="ab\x00")["total"] >= 0
    assert client.get("/api/recherche/", params={"q": "a"}).status_code == 422
    assert client.get("/api/recherche/", params={"q": "ab", "type": "membre"}).status_code == 422


def test_recherche_ne_revele_ni_membre_ni_coordonnees(client, contenus):
    for q in ("Zoumarou", "secret.perso", "fall@example.com", "770000000"):
        assert _chercher(client, q=q)["total"] == 0
    texte = client.get("/api/recherche/", params={"q": "reeducation"}).text
    assert "example.com" not in texte and "Zoumarou" not in texte


def test_stats_comptent_les_nouveaux_contenus(client, contenus):
    s = client.get("/api/stats/public").json()
    assert s["evenements_count"] == 1 and s["articles_count"] == 2
