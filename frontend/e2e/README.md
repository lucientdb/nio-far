# Tests end-to-end (Playwright)

Parcours testés : accueil, connexion, inscription, en-têtes de sécurité du
frontend, connexion d'un membre, protection des routes privées.

## Lancer en local
1. Backend (depuis `backend/`, base de test seedée, sur le port 8010) :
   `uvicorn main:app --port 8010`
2. Frontend de production sur le port 3100 :
   `BACKEND_URL=http://127.0.0.1:8010 npm run build && BACKEND_URL=http://127.0.0.1:8010 npx next start -p 3100`
3. Tests (navigateur Chrome du système) :
   `PW_SYSTEM_CHROME=1 npx playwright test`

Comptes attendus : un membre `alice@example.com` / `Password123`
(variables `E2E_USER_EMAIL` / `E2E_USER_PASSWORD` pour personnaliser).
