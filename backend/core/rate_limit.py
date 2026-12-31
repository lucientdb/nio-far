"""
Limiteur de débit (rate limiting) en mémoire, par adresse IP et par « seau ».

But : ralentir les attaques par force brute (connexion, code OTP) et l'envoi
d'emails en masse. Léger, sans dépendance externe ni base : une fenêtre
glissante par (IP, seau) gardée en mémoire du processus.

Limite : sur un hébergement sans état partagé entre instances (ex. Vercel),
le compteur est par instance. C'est une protection utile mais pas un rempart
distribué ; pour un vrai cap global, brancher Redis sur la même interface.
"""
from __future__ import annotations

import os
import threading
import time
from collections import defaultdict, deque

from fastapi import Depends, HTTPException, Request, status

# Désactivable pour les tests ou un environnement maîtrisé.
RATE_LIMIT_ENABLED = os.getenv("RATE_LIMIT_ENABLED", "true").lower() not in ("0", "false", "no")

_lock = threading.Lock()
_hits: dict[str, deque[float]] = defaultdict(deque)


def client_ip(request: Request) -> str:
    """IP réelle de l'appelant, en tenant compte du proxy (X-Forwarded-For)."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        # Premier maillon = client d'origine
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _check(key: str, max_requests: int, window_seconds: float) -> tuple[bool, int]:
    now = time.monotonic()
    with _lock:
        bucket = _hits[key]
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            retry_after = max(1, int(window_seconds - (now - bucket[0])))
            return False, retry_after
        bucket.append(now)
        return True, 0


def rate_limiter(max_requests: int, window_seconds: float, bucket: str):
    """
    Construit une dépendance FastAPI qui limite `max_requests` par
    `window_seconds` et par IP, dans l'espace de noms `bucket`.
    Renvoie 429 avec l'en-tête Retry-After quand la limite est dépassée.
    """

    def dependency(request: Request) -> None:
        if not RATE_LIMIT_ENABLED:
            return
        key = f"{bucket}:{client_ip(request)}"
        allowed, retry_after = _check(key, max_requests, window_seconds)
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Trop de tentatives. Réessayez dans un instant.",
                headers={"Retry-After": str(retry_after)},
            )

    return Depends(dependency)


def reset() -> None:
    """Vide tous les compteurs (utilisé par les tests)."""
    with _lock:
        _hits.clear()
