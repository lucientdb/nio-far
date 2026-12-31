"""Tests en-têtes de sécurité, rate limiting et upload."""
import io
import importlib
import pytest


def test_security_headers_present(client):
    r = client.get("/health")
    assert r.status_code == 200
    h = r.headers
    assert h.get("x-content-type-options") == "nosniff"
    assert h.get("x-frame-options") == "DENY"
    assert "content-security-policy" in h
    assert "referrer-policy" in h


def test_strict_csp_on_api(client):
    r = client.get("/api/stats/public")
    assert "default-src 'none'" in r.headers.get("content-security-policy", "")


def test_rate_limit_blocks_brute_force(monkeypatch):
    # Réactive le rate limiting (désactivé par défaut dans les tests)
    from core import rate_limit
    monkeypatch.setattr(rate_limit, "RATE_LIMIT_ENABLED", True)
    rate_limit.reset()
    import main
    from fastapi.testclient import TestClient
    c = TestClient(main.app)
    codes = [
        c.post("/api/auth/login", json={"email": "x@example.com", "mot_de_passe": "Nope123456"}).status_code
        for _ in range(15)
    ]
    assert 429 in codes, "les tentatives répétées doivent finir en 429"
    rate_limit.reset()


def test_upload_requires_auth(client):
    r = client.post("/api/uploads/avatar", files={"file": ("a.png", b"x", "image/png")})
    assert r.status_code in (401, 403)


def test_upload_rejects_non_image(client, make_user, auth_header):
    make_user("up@example.com")
    r = client.post(
        "/api/uploads/avatar",
        files={"file": ("evil.svg", b"<svg onload=alert(1)>", "image/svg+xml")},
        headers=auth_header("up@example.com"),
    )
    assert r.status_code == 400, "type non autorisé doit être refusé"


def test_upload_rejects_oversized_file(client, make_user, auth_header):
    make_user("up2@example.com")
    big = b"\x89PNG\r\n\x1a\n" + b"0" * (6 * 1024 * 1024)
    r = client.post(
        "/api/uploads/avatar",
        files={"file": ("big.png", big, "image/png")},
        headers=auth_header("up2@example.com"),
    )
    assert r.status_code == 413


def test_upload_rejects_fake_image_content(client, make_user, auth_header):
    """Content-Type image/png mais octets non-image → refusé (anti-polyglotte)."""
    make_user("up3@example.com")
    r = client.post(
        "/api/uploads/avatar",
        files={"file": ("fake.png", b"<html><script>alert(1)</script></html>", "image/png")},
        headers=auth_header("up3@example.com"),
    )
    assert r.status_code == 400
