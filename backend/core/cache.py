"""
Cache CDN des réponses publiques.

Sur Vercel, une réponse portant `s-maxage` est gardée en cache par le CDN et resservie
sans réveiller la fonction ni interroger la base. Vercel ne met jamais en cache une
requête qui porte un en-tête Authorization : les personnes connectées reçoivent donc
toujours des données fraîches et personnalisées, seuls les visiteurs anonymes
partagent la version en cache.
"""
import os

# Lectures publiques (listes et fiches) que tout visiteur anonyme voit à l'identique
PUBLIC_PREFIXES = (
    "/api/stats/public",
    "/api/posts",
    "/api/forums",
    "/api/jobs",
    "/api/podcasts",
    "/api/photos",
    "/api/ressources",
    "/api/experts",
    "/api/annuaire-services",
    "/api/temoignages",
    "/api/evenements",
    "/api/articles",
    "/api/recherche",
)
# Chemins personnels qui commencent comme un préfixe public
PRIVATE_SUFFIXES = ("/me", "/me/", "/pending", "/pending/", "/admin", "/admin/", "/all", "/all/")

CDN_TTL = int(os.getenv("CDN_CACHE_SECONDS", "15"))
CACHE_VALUE = f"public, max-age=0, s-maxage={CDN_TTL}, stale-while-revalidate=60".encode()


def _cacheable(scope) -> bool:
    if CDN_TTL <= 0 or scope["method"] not in ("GET", "HEAD"):
        return False
    path = scope["path"]
    if not path.startswith(PUBLIC_PREFIXES) or "/me/" in path or path.endswith(PRIVATE_SUFFIXES):
        return False
    return not any(k == b"authorization" for k, _ in scope["headers"])


class PublicCacheMiddleware:
    """Ajoute Cache-Control (s-maxage) aux réponses 200 des lectures publiques anonymes."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not _cacheable(scope):
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message):
            if message["type"] == "http.response.start" and message["status"] == 200:
                headers = [(k, v) for k, v in message.get("headers", []) if k.lower() != b"cache-control"]
                headers.append((b"cache-control", CACHE_VALUE))
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_wrapper)
