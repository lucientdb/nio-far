"""
En-têtes de sécurité HTTP ajoutés à chaque réponse de l'API.

- X-Content-Type-Options: nosniff      → empêche le navigateur de deviner le type MIME
- X-Frame-Options: DENY                 → anti clickjacking (pas d'iframe)
- Referrer-Policy                       → ne fuite pas l'URL complète vers l'extérieur
- Cross-Origin-Opener-Policy            → isole le contexte de navigation
- Content-Security-Policy               → l'API ne renvoie que du JSON : tout verrouillé

La page de doc interactive (/docs, /redoc) charge Swagger/ReDoc depuis un CDN :
on y applique une CSP permissive pour ne pas la casser, et la CSP stricte partout ailleurs.
"""
from starlette.types import ASGIApp, Message, Receive, Scope, Send

_STRICT_CSP = b"default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
_DOCS_CSP = (
    b"default-src 'self'; "
    b"script-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; "
    b"style-src 'self' https://cdn.jsdelivr.net 'unsafe-inline'; "
    b"img-src 'self' data: https://fastapi.tiangolo.com; "
    b"worker-src 'self' blob:; frame-ancestors 'none'"
)
_DOCS_PATHS = ("/docs", "/redoc", "/openapi.json")

_COMMON = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"cross-origin-opener-policy", b"same-origin"),
    (b"permissions-policy", b"geolocation=(), microphone=(), camera=()"),
]


class SecurityHeadersMiddleware:
    """Middleware ASGI pur : ajoute les en-têtes de sécurité à chaque réponse HTTP."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        csp = _DOCS_CSP if path.startswith(_DOCS_PATHS) else _STRICT_CSP

        async def send_wrapper(message: Message) -> None:
            if message["type"] == "http.response.start":
                existing = message.get("headers", [])
                have = {k.lower() for k, _ in existing}
                added = [(k, v) for k, v in _COMMON if k not in have]
                added.append((b"content-security-policy", csp))
                message = {**message, "headers": list(existing) + added}
            await send(message)

        await self.app(scope, receive, send_wrapper)
