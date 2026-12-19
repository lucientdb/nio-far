"""
Limite le nombre de requêtes traitées en même temps par instance.

Pourquoi : FastAPI exécute les dépendances synchrones (get_db, get_current_user) et la
route dans des threads différents. Une requête peut donc garder une connexion à la base
pendant qu'elle attend un thread libre, alors que tous les threads attendent une
connexion : sous forte charge, tout se bloque jusqu'au délai d'attente du pool (erreurs 500).

En laissant entrer au plus autant de requêtes qu'il y a de connexions dans le pool,
chaque requête admise est sûre d'en obtenir une. Les suivantes patientent quelques
secondes dans une file, puis reçoivent un 503 « réessayez » plutôt que de bloquer l'instance.
"""
import asyncio
import json
import os

from database import MAX_CONNECTIONS

QUEUE_TIMEOUT = float(os.getenv("REQUEST_QUEUE_TIMEOUT", "20"))
_BUSY_BODY = json.dumps({"detail": "Le serveur est très sollicité, réessayez dans un instant."}).encode()


class ConcurrencyLimitMiddleware:
    def __init__(self, app, limit: int = MAX_CONNECTIONS):
        self.app = app
        self.limit = limit
        self._sem: asyncio.Semaphore | None = None

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] == "OPTIONS":
            await self.app(scope, receive, send)
            return
        if self._sem is None:
            self._sem = asyncio.Semaphore(self.limit)
        try:
            await asyncio.wait_for(self._sem.acquire(), timeout=QUEUE_TIMEOUT)
        except asyncio.TimeoutError:
            await send({
                "type": "http.response.start",
                "status": 503,
                "headers": [(b"content-type", b"application/json"), (b"retry-after", b"2")],
            })
            await send({"type": "http.response.body", "body": _BUSY_BODY})
            return
        try:
            await self.app(scope, receive, send)
        finally:
            self._sem.release()
