import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.routing import Match

from core.cache import PublicCacheMiddleware
from core.concurrency import ConcurrencyLimitMiddleware
from core.security_headers import SecurityHeadersMiddleware

app = FastAPI(
    title="Inclusion Sénégal API",
    version="2.0.0",
    description="API pour la plateforme d'inclusion des personnes en situation de handicap",
    debug=os.getenv("DEBUG", "false").lower() in ("1", "true", "yes"),
)

origins = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
]
# Domaines du frontend déployé, séparés par des virgules
# ex : FRONTEND_ORIGINS=https://nio-far.vercel.app
origins += [o.strip().rstrip("/") for o in os.getenv("FRONTEND_ORIGINS", "").split(",") if o.strip()]

# LAN / localhost variants (e.g. http://10.x.x.x:3000) for local device testing
ORIGIN_REGEX = (
    r"https?://("
    r"localhost|127\.0\.0\.1|"
    r"10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
    r"192\.168\.\d{1,3}\.\d{1,3}|"
    r"172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}"
    r")(:\d+)?"
)


class PrivateNetworkMiddleware:
    """Allow Chrome Private Network Access preflights (LAN page → 127.0.0.1 API).

    Middleware ASGI pur : plus léger que BaseHTTPMiddleware, appelé à chaque requête.
    """

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_wrapper(message):
            if message["type"] == "http.response.start":
                message = {
                    **message,
                    "headers": list(message.get("headers", [])) + [(b"access-control-allow-private-network", b"true")],
                }
            await send(message)

        await self.app(scope, receive, send_wrapper)


app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=ORIGIN_REGEX,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(PrivateNetworkMiddleware)
# En-têtes de sécurité (nosniff, anti-clickjacking, CSP) sur chaque réponse
app.add_middleware(SecurityHeadersMiddleware)
# Cache CDN des lectures publiques anonymes (voir core/cache.py)
app.add_middleware(PublicCacheMiddleware)
# Pas plus de requêtes simultanées que de connexions à la base (voir core/concurrency.py)
app.add_middleware(ConcurrencyLimitMiddleware)

# Pas de redirection « / final » : derrière le proxy du site, FastAPI redirigeait vers
# sa propre adresse, le navigateur perdait l'en-tête Authorization et l'utilisateur
# était déconnecté. On accepte donc /api/xxx et /api/xxx/ sans redirection.
app.router.redirect_slashes = False


class TrailingSlashMiddleware:
    """Si /chemin n'existe pas mais /chemin/ oui (ou l'inverse), réécrit la requête en interne."""

    def __init__(self, asgi_app):
        self.app = asgi_app

    async def __call__(self, scope, receive, send):
        if scope["type"] == "http":
            path = scope["path"]
            if path != "/" and not self._matches(scope, path):
                alt = path[:-1] if path.endswith("/") else path + "/"
                if self._matches(scope, alt):
                    scope = dict(scope, path=alt, raw_path=alt.encode())
        await self.app(scope, receive, send)

    @staticmethod
    def _matches(scope, path) -> bool:
        probe = dict(scope, path=path)
        for route in app.router.routes:
            match, _ = route.matches(probe)
            if match == Match.FULL:
                return True
        return False


app.add_middleware(TrailingSlashMiddleware)


@app.get("/")
def root():
    return {"message": "API Inclusion Sénégal opérationnelle ✓"}


@app.get("/health")
def health():
    return {"status": "ok"}


from routers import auth, users, posts, forums, podcasts, jobs, experts, temoignages, dashboard, ressources, annuaire_services, photos, stats, uploads, messaging, moderation, admin, verification, candidatures, evenements, articles, recherche

STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
try:
    os.makedirs(os.path.join(STATIC_DIR, "avatars"), exist_ok=True)
except OSError:
    # Système de fichiers en lecture seule (ex. Vercel) : les avatars passent par Cloudinary
    pass
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")

app.include_router(auth.router, prefix="/api/auth", tags=["Auth"])
app.include_router(users.router, prefix="/api/users", tags=["Users"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["Dashboard"])
app.include_router(stats.router, prefix="/api/stats", tags=["Stats"])
app.include_router(forums.router, prefix="/api/forums", tags=["Forums"])
app.include_router(posts.router, prefix="/api/posts", tags=["Posts"])
app.include_router(messaging.router, prefix="/api", tags=["Messaging"])
app.include_router(podcasts.router, prefix="/api/podcasts", tags=["Podcasts"])
app.include_router(jobs.router, prefix="/api/jobs", tags=["Jobs"])
app.include_router(candidatures.router, prefix="/api/candidatures", tags=["Candidatures"])
app.include_router(experts.router, prefix="/api/experts", tags=["Experts"])
app.include_router(temoignages.router, prefix="/api/temoignages", tags=["Témoignages"])
app.include_router(ressources.router, prefix="/api/ressources", tags=["Ressources"])
app.include_router(annuaire_services.router, prefix="/api/annuaire-services", tags=["Annuaire Services"])
app.include_router(photos.router, prefix="/api/photos", tags=["Photos"])
app.include_router(uploads.router, prefix="/api/uploads", tags=["Uploads"])
app.include_router(verification.router, prefix="/api/verification", tags=["Verification"])
app.include_router(evenements.router, prefix="/api/evenements", tags=["Agenda"])
app.include_router(articles.router, prefix="/api/articles", tags=["Articles"])
app.include_router(recherche.router, prefix="/api/recherche", tags=["Recherche"])
app.include_router(moderation.router, prefix="/api/moderation", tags=["Modération"])
app.include_router(admin.router, prefix="/api/admin", tags=["Administration"])

