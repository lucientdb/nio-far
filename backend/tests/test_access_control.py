"""Tests de contrôle d'accès (autorisation par rôle et propriété)."""
import pytest
from models.user import UserRole


def test_admin_stats_forbidden_for_normal_user(client, make_user, auth_header):
    make_user("u1@example.com")
    r = client.get("/api/admin/stats", headers=auth_header("u1@example.com"))
    assert r.status_code == 403


def test_admin_stats_ok_for_admin(client, make_user, auth_header):
    make_user("admin@example.com", role=UserRole.admin)
    r = client.get("/api/admin/stats", headers=auth_header("admin@example.com"))
    assert r.status_code == 200
    assert "users" in r.json()


def test_admin_list_users_forbidden_for_expert(client, make_user, auth_header):
    make_user("exp@example.com", role=UserRole.expert)
    r = client.get("/api/admin/users", headers=auth_header("exp@example.com"))
    assert r.status_code == 403


def test_normal_user_cannot_create_forum(client, make_user, auth_header):
    make_user("u2@example.com")
    r = client.post("/api/forums/", json={"titre": "Test", "description": "x"},
                    headers=auth_header("u2@example.com"))
    assert r.status_code == 403


def test_expert_can_create_forum(client, make_user, auth_header):
    make_user("exp2@example.com", role=UserRole.expert)
    r = client.post("/api/forums/", json={"titre": "Forum expert", "description": "x"},
                    headers=auth_header("exp2@example.com"))
    assert r.status_code == 201, r.text


def test_user_cannot_post_job(client, make_user, auth_header):
    make_user("u3@example.com")
    r = client.post("/api/jobs/", json={"titre": "Dev", "entreprise": "ACME", "description": "..."},
                    headers=auth_header("u3@example.com"))
    assert r.status_code == 403


def test_company_can_post_job(client, make_user, auth_header):
    make_user("co@example.com", role=UserRole.entreprise)
    r = client.post("/api/jobs/", json={"titre": "Dev", "entreprise": "ACME", "description": "..."},
                    headers=auth_header("co@example.com"))
    assert r.status_code == 201, r.text


def test_user_cannot_change_roles(client, make_user, auth_header):
    make_user("u4@example.com")
    victim = make_user("victim@example.com")
    r = client.put(f"/api/users/{victim.id}/role", json={"role": "admin"},
                   headers=auth_header("u4@example.com"))
    assert r.status_code == 403


def test_user_cannot_delete_another_users_post(client, db, make_user, auth_header):
    from models import Forum, Post
    from models.post import PostStatut
    owner = make_user("owner@example.com", role=UserRole.expert)
    forum = Forum(titre="F", description="d", createur_id=owner.id)
    db.add(forum); db.commit(); db.refresh(forum)
    post = Post(titre="T", contenu="C", user_id=owner.id, forum_id=forum.id,
                statut=PostStatut.approuve, est_publie=True)
    db.add(post); db.commit(); db.refresh(post)
    make_user("intruder@example.com")
    r = client.delete(f"/api/posts/{post.id}", headers=auth_header("intruder@example.com"))
    assert r.status_code == 403


def test_user_cannot_disable_self_via_admin_route(client, make_user, auth_header):
    make_user("u5@example.com")
    victim = make_user("v5@example.com")
    r = client.put(f"/api/admin/users/{victim.id}/toggle-active",
                   headers=auth_header("u5@example.com"))
    assert r.status_code == 403
