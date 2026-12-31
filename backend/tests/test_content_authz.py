"""Tests d'autorisation métier : modération, signalements, propriété du contenu."""
from models.user import UserRole


def _forum_with_post(db, owner, published=True):
    from models import Forum, Post
    from models.post import PostStatut
    forum = Forum(titre="F", description="d", createur_id=owner.id)
    db.add(forum); db.commit(); db.refresh(forum)
    post = Post(titre="T", contenu="C", user_id=owner.id, forum_id=forum.id,
                statut=PostStatut.approuve if published else PostStatut.en_attente,
                est_publie=published)
    db.add(post); db.commit(); db.refresh(post)
    return forum, post


# ── Signalements (un membre doit pouvoir signaler) ──────────────────────
def test_normal_user_can_report_content(client, make_user, auth_header):
    make_user("reporter@example.com")
    r = client.post("/api/moderation/signaler",
                    json={"cible_type": "post", "cible_id": 1, "raison": "Contenu inapproprié"},
                    headers=auth_header("reporter@example.com"))
    assert r.status_code == 201, r.text


def test_report_requires_authentication(client):
    r = client.post("/api/moderation/signaler",
                    json={"cible_type": "post", "cible_id": 1, "raison": "spam spam"})
    assert r.status_code in (401, 403)


def test_moderation_queue_forbidden_for_normal_user(client, make_user, auth_header):
    make_user("nmu@example.com")
    r = client.get("/api/moderation/queue", headers=auth_header("nmu@example.com"))
    assert r.status_code == 403


def test_moderation_queue_ok_for_admin(client, make_user, auth_header):
    make_user("modadmin@example.com", role=UserRole.admin)
    r = client.get("/api/moderation/queue", headers=auth_header("modadmin@example.com"))
    assert r.status_code == 200


# ── Propriété du contenu ────────────────────────────────────────────────
def test_non_owner_cannot_update_job(client, db, make_user, auth_header):
    from models import Job
    owner = make_user("jobowner@example.com", role=UserRole.entreprise)
    job = Job(titre="Dev", entreprise="ACME", description="x", user_id=owner.id)
    db.add(job); db.commit(); db.refresh(job)
    make_user("other@example.com", role=UserRole.entreprise)
    r = client.put(f"/api/jobs/{job.id}", json={"titre": "Pirate"},
                   headers=auth_header("other@example.com"))
    assert r.status_code == 403


def test_non_owner_cannot_update_temoignage(client, db, make_user, auth_header):
    from models import Temoignage
    owner = make_user("towner@example.com")
    t = Temoignage(titre="T", contenu="C" * 25, note=5, service="forum",
                   user_id=owner.id, est_publie=True)
    db.add(t); db.commit(); db.refresh(t)
    make_user("tother@example.com")
    r = client.put(f"/api/temoignages/{t.id}", json={"titre": "Modifié"},
                   headers=auth_header("tother@example.com"))
    assert r.status_code == 403


def test_owner_can_update_own_temoignage(client, db, make_user, auth_header):
    from models import Temoignage
    owner = make_user("towner2@example.com")
    t = Temoignage(titre="T", contenu="C" * 25, note=4, service="emploi",
                   user_id=owner.id, est_publie=True)
    db.add(t); db.commit(); db.refresh(t)
    r = client.put(f"/api/temoignages/{t.id}", json={"titre": "Mon titre"},
                   headers=auth_header("towner2@example.com"))
    assert r.status_code == 200


# ── Messagerie : pas d'accès au courrier d'autrui ───────────────────────
def test_cannot_mark_others_message_read(client, db, make_user, auth_header):
    from models import Message
    a = make_user("a_msg@example.com")
    b = make_user("b_msg@example.com")
    m = Message(sender_id=a.id, receiver_id=b.id, contenu="privé")
    db.add(m); db.commit(); db.refresh(m)
    # Un tiers ne peut pas marquer ce message comme lu
    make_user("c_msg@example.com")
    r = client.put(f"/api/messages/{m.id}/read", headers=auth_header("c_msg@example.com"))
    assert r.status_code == 404


# ── Modération de post par un expert non propriétaire du forum ──────────
def test_foreign_expert_cannot_approve_post(client, db, make_user, auth_header):
    owner = make_user("forumowner@example.com", role=UserRole.expert)
    _, post = _forum_with_post(db, owner, published=False)
    make_user("otherexpert@example.com", role=UserRole.expert)
    r = client.put(f"/api/posts/{post.id}/approve", headers=auth_header("otherexpert@example.com"))
    assert r.status_code == 403


# ── Workflow de publication selon le rôle ───────────────────────────────
def test_normal_user_post_goes_to_moderation(client, db, make_user, auth_header):
    expert = make_user("fexpert@example.com", role=UserRole.expert)
    from models import Forum
    forum = Forum(titre="FA", description="d", createur_id=expert.id)
    db.add(forum); db.commit(); db.refresh(forum)
    make_user("poster@example.com")
    r = client.post("/api/posts/", json={"titre": "Hello", "contenu": "World", "forum_id": forum.id},
                    headers=auth_header("poster@example.com"))
    assert r.status_code == 201
    assert r.json()["est_publie"] is False  # en attente de modération


def test_expert_post_is_auto_published(client, db, make_user, auth_header):
    expert = make_user("fexpert2@example.com", role=UserRole.expert)
    from models import Forum
    forum = Forum(titre="FB", description="d", createur_id=expert.id)
    db.add(forum); db.commit(); db.refresh(forum)
    r = client.post("/api/posts/", json={"titre": "Hi", "contenu": "There", "forum_id": forum.id},
                    headers=auth_header("fexpert2@example.com"))
    assert r.status_code == 201
    assert r.json()["est_publie"] is True


# ── Changement de mot de passe ──────────────────────────────────────────
def test_password_change_requires_correct_old(client, make_user, auth_header):
    make_user("pw@example.com", password="Password123")
    r = client.put("/api/users/me/password",
                   json={"ancien_mot_de_passe": "Wrong999999", "nouveau_mot_de_passe": "NewPass123"},
                   headers=auth_header("pw@example.com"))
    assert r.status_code == 400


def test_inactive_user_profile_returns_404(client, db, make_user, auth_header):
    victim = make_user("ghost@example.com", est_actif=False)
    make_user("viewer@example.com")
    r = client.get(f"/api/users/profile/{victim.id}", headers=auth_header("viewer@example.com"))
    assert r.status_code == 404
