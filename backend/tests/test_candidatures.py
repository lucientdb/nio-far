"""Candidatures avec CV : parcours, droits d'accès, contrôle et chiffrement du fichier."""
import io
import zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import pytest

from core import cv_storage
from models import Candidature, Job, Notification
from models.user import UserRole

PDF = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF CONTENU-SECRET"


def _docx(*extra, corps=b"<w/>"):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", "<Types/>")
        z.writestr("word/document.xml", corps)
        for nom in extra:
            z.writestr(nom, "x")
    return buf.getvalue()


@pytest.fixture
def scene(client, db, make_user, auth_header):
    """Un candidat, un recruteur avec une offre, et un autre recruteur."""
    recruteur = make_user("rh@example.com", role=UserRole.entreprise, is_verified=True)
    make_user("rh2@example.com", role=UserRole.entreprise, is_verified=True)
    candidat = make_user("cand@example.com", nom="Ndiaye", prenom="Fatou")
    job = Job(titre="Comptable", entreprise="ACME", description="x", user_id=recruteur.id)
    db.add(job); db.commit(); db.refresh(job)

    class S:
        pass
    s = S()
    s.job, s.candidat, s.recruteur = job, candidat, recruteur
    s.h_cand, s.h_rh, s.h_rh2 = (auth_header(e) for e in ("cand@example.com", "rh@example.com", "rh2@example.com"))

    def postuler(content=PDF, headers=None, **data):
        data = {"job_id": job.id, "consentement": "true", "message": "Bonjour", **data}
        return client.post("/api/candidatures/", data=data, headers=headers or s.h_cand,
                           files={"cv": ("../../mon cv.exe", content, "application/pdf")})
    s.postuler = postuler
    return s


def test_apply_and_recruiter_downloads_cv(client, db, scene):
    r = scene.postuler()
    assert r.status_code == 201, r.text
    cid = r.json()["id"]
    assert db.query(Notification).filter_by(user_id=scene.recruteur.id, type="candidature").count() == 1

    recues = client.get("/api/candidatures/recues", headers=scene.h_rh).json()
    assert [c["id"] for c in recues] == [cid]
    r = client.get(f"/api/candidatures/{cid}/cv", headers=scene.h_rh)
    assert r.status_code == 200 and r.content == PDF
    assert r.headers["content-disposition"] == 'attachment; filename="CV_Fatou_Ndiaye.pdf"'
    assert r.headers["cache-control"] == "no-store"
    assert r.headers["x-content-type-options"] == "nosniff"

    mine = client.get("/api/candidatures/me", headers=scene.h_cand)
    assert mine.headers["cache-control"] == "no-store"
    assert mine.json()[0]["statut"] == "vue" and mine.json()[0]["cv_consulte_le"]


def test_candidate_reading_own_cv_does_not_mark_it_seen(client, scene):
    cid = scene.postuler().json()["id"]
    assert client.get(f"/api/candidatures/{cid}/cv", headers=scene.h_cand).content == PDF
    assert client.get("/api/candidatures/me", headers=scene.h_cand).json()[0]["statut"] == "envoyee"


def test_private_fields_not_exposed_to_recruiter(client, db, scene):
    scene.candidat.type_handicap = "Handicap visuel"
    db.commit()
    scene.postuler()
    texte = client.get("/api/candidatures/recues", headers=scene.h_rh).text
    assert "cand@example.com" not in texte and "visuel" not in texte


def test_cv_unreachable_by_anyone_else(client, make_user, auth_header, scene):
    cid = scene.postuler().json()["id"]
    make_user("autre@example.com")
    make_user("adm@example.com", role=UserRole.admin)
    make_user("exp@example.com", role=UserRole.expert)
    url = f"/api/candidatures/{cid}"
    for h in [scene.h_rh2] + [auth_header(e) for e in ("autre@example.com", "adm@example.com", "exp@example.com")]:
        assert client.get(f"{url}/cv", headers=h).status_code == 404
        assert client.put(f"{url}/statut", json={"statut": "refusee"}, headers=h).status_code == 404
        assert client.delete(url, headers=h).status_code == 404
    assert client.get("/api/candidatures/recues", headers=scene.h_rh2).json() == []
    assert client.get("/api/candidatures/recues", params={"job_id": scene.job.id}, headers=scene.h_rh2).json() == []


@pytest.mark.parametrize("methode,chemin", [
    ("get", "/me"), ("get", "/recues"), ("get", "/1/cv"), ("put", "/1/statut"), ("delete", "/1"), ("post", "/")])
def test_authentication_required(client, methode, chemin):
    assert getattr(client, methode)(f"/api/candidatures{chemin}").status_code in (401, 403)


def test_cv_encrypted_in_database_and_not_on_disk(db, scene):
    scene.postuler()
    c = db.query(Candidature).one()
    assert b"CONTENU-SECRET" not in bytes(c.cv_chiffre) and b"%PDF" not in bytes(c.cv_chiffre)
    with pytest.raises(cv_storage.CVIllisible):  # recopié sur une autre candidature
        cv_storage.dechiffrer(bytes(c.cv_chiffre), c.job_id, c.user_id + 1)
    static = Path(__file__).parent.parent / "static"
    assert not [p for p in static.rglob("*") if p.is_file() and b"CONTENU-SECRET" in p.read_bytes()]


def test_wrong_key_gives_clean_error(client, scene, monkeypatch):
    cid = scene.postuler().json()["id"]
    monkeypatch.setenv("CV_ENCRYPTION_KEY", "une-autre-cle-de-chiffrement")
    assert client.get(f"/api/candidatures/{cid}/cv", headers=scene.h_rh).status_code == 503


@pytest.mark.parametrize("contenu,code", [
    (b"", 400),
    (b"MZ\x90\x00 executable", 400),
    (b"<html><script>alert(1)</script>", 400),
    (b"%PDF-1.4 /OpenAction << /S /JavaScript >>", 400),
    (b"PK\x03\x04 pas un zip", 400),
    (_docx("word/vbaProject.bin"), 400),
    (_docx(corps=b"0" * (51 * 1024 * 1024)), 400),
    (b"%PDF-" + b"0" * cv_storage.MAX_CV_SIZE, 413),
])
def test_bad_files_rejected(db, scene, contenu, code):
    assert scene.postuler(contenu).status_code == code
    assert db.query(Candidature).count() == 0


def test_docx_accepted(client, scene):
    r = scene.postuler(_docx())
    assert r.status_code == 201 and r.json()["cv_type"] == "docx"


def test_consent_required(scene):
    assert scene.postuler(consentement="false").status_code == 400


def test_cannot_apply_twice_but_can_after_withdrawal(client, db, scene):
    cid = scene.postuler().json()["id"]
    assert scene.postuler().status_code == 409
    assert client.delete(f"/api/candidatures/{cid}", headers=scene.h_rh).status_code == 403
    assert client.delete(f"/api/candidatures/{cid}", headers=scene.h_cand).status_code == 200
    assert db.query(Candidature).count() == 0
    assert scene.postuler().status_code == 201


def test_closed_expired_or_missing_job(db, scene):
    assert scene.postuler(job_id=999999).status_code == 404
    scene.job.expire_le = datetime.now(timezone.utc) - timedelta(days=1)
    db.commit()
    assert scene.postuler().status_code == 400
    scene.job.expire_le, scene.job.est_actif = None, False
    db.commit()
    assert scene.postuler().status_code == 400


def test_recruiter_cannot_apply(scene):
    assert scene.postuler(headers=scene.h_rh2).status_code == 403


def test_message_length_and_nul(client, scene):
    assert scene.postuler(message="a" * 2001).status_code == 400
    assert scene.postuler(message="a\x00b").json()["message"] == "ab"


def test_status_update_notifies_candidate(client, db, scene):
    cid = scene.postuler().json()["id"]
    url = f"/api/candidatures/{cid}/statut"
    assert client.put(url, json={"statut": "retenue"}, headers=scene.h_cand).status_code == 403
    assert client.put(url, json={"statut": "nimporte"}, headers=scene.h_rh).status_code == 422
    for _ in range(2):
        assert client.put(url, json={"statut": "retenue"}, headers=scene.h_rh).json()["statut"] == "retenue"
    assert db.query(Notification).filter_by(user_id=scene.candidat.id).count() == 1


def test_expired_cv_is_erased(client, db, scene):
    cid = scene.postuler().json()["id"]
    c = db.query(Candidature).one()
    c.cv_expire_le = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    assert client.get(f"/api/candidatures/{cid}/cv", headers=scene.h_rh).status_code == 410
    db.expire_all()
    assert db.query(Candidature).one().cv_chiffre is None
    assert client.get("/api/candidatures/me", headers=scene.h_cand).json()[0]["cv_disponible"] is False


def test_deleting_job_erases_cv(client, db, scene):
    scene.postuler()
    assert client.delete(f"/api/jobs/{scene.job.id}", headers=scene.h_rh).status_code == 200
    assert db.query(Candidature).count() == 0


def test_deleting_candidate_account_erases_cv(client, db, make_user, auth_header, scene):
    scene.postuler()
    make_user("adm@example.com", role=UserRole.admin)
    r = client.delete(f"/api/admin/users/{scene.candidat.id}", headers=auth_header("adm@example.com"))
    assert r.status_code == 200, r.text
    assert db.query(Candidature).count() == 0


def test_only_verified_recruiter_receives_cv(client, db, make_user, auth_header, scene):
    make_user("adm@example.com", role=UserRole.admin, is_verified=False)
    h_adm = auth_header("adm@example.com")
    cid = scene.postuler().json()["id"]
    admin_url = f"/api/admin/users/{scene.recruteur.id}"
    job_url = f"/api/jobs/{scene.job.id}"
    assert client.get(job_url).json()["auteur"]["is_verified"] is True

    # Vérification retirée : plus aucun accès, même aux CV déjà reçus
    assert client.put(f"{admin_url}/unverify", headers=h_adm).status_code == 200
    assert client.get(job_url).json()["auteur"]["is_verified"] is False
    assert client.get("/api/candidatures/recues", headers=scene.h_rh).status_code == 403
    assert client.get(f"/api/candidatures/{cid}/cv", headers=scene.h_rh).status_code == 404
    assert client.put(f"/api/candidatures/{cid}/statut", json={"statut": "retenue"}, headers=scene.h_rh).status_code == 404
    # Le candidat, lui, garde la main
    assert client.delete(f"/api/candidatures/{cid}", headers=scene.h_cand).status_code == 200
    assert scene.postuler().status_code == 403
    assert db.query(Candidature).count() == 0

    assert client.put(f"{admin_url}/verify", headers=scene.h_rh).status_code == 403  # pas soi-même
    assert client.put(f"{admin_url}/verify", headers=h_adm).status_code == 200
    assert db.query(Notification).filter_by(user_id=scene.recruteur.id, type="verification").count() == 1
    assert scene.postuler().status_code == 201


def test_offer_posted_by_admin_accepts_cv(db, make_user, scene):
    admin = make_user("adm@example.com", role=UserRole.admin, is_verified=False)
    job = Job(titre="Offre relayée", entreprise="Partenaire", description="x", user_id=admin.id)
    db.add(job); db.commit()
    assert scene.postuler(job_id=job.id).status_code == 201


def test_single_alembic_head():
    """Deux migrations parties de la même révision feraient échouer init_db.py."""
    from alembic.config import Config
    from alembic.script import ScriptDirectory
    cfg = Config()
    cfg.set_main_option("script_location", str(Path(__file__).parent.parent / "alembic"))
    assert len(ScriptDirectory.from_config(cfg).get_heads()) == 1
