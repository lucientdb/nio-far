# Audit de sécurité et durcissement — Nio-Far

Audit mené sur la branche `luc` (version déployée) puis corrigé sur `securite-durcissement`,
en appliquant une démarche agile avec cinq rôles : Scrum Master, dev front, dev back,
DevOps et ingénieur sécurité applicative web. Test autorisé par le propriétaire du projet.

## Résumé

| Gravité | Faille | État |
|---|---|---|
| Élevée | Dépendance JWT non maintenue (`python-jose`) + chaîne `ecdsa`/`rsa`/`pyasn1` vulnérable | ✅ Corrigé |
| Élevée | Aucune limite de débit → force brute sur connexion / OTP, envoi d'emails en masse | ✅ Corrigé |
| Moyenne | Un refresh token était accepté comme token d'accès | ✅ Corrigé |
| Moyenne | `GET /api/users/search` ouvert aux anonymes → énumération de l'annuaire des membres | ✅ Corrigé |
| Moyenne | En-têtes de sécurité HTTP absents (clickjacking, sniffing MIME, pas de CSP) | ✅ Corrigé |
| Moyenne | Upload d'avatar validé uniquement sur le `Content-Type` (contrôlé par le client) | ✅ Corrigé |
| Faible | L'inscription renvoyait le détail technique des erreurs 500 (fuite d'information) | ✅ Corrigé |
| Faible | Robustesse du mot de passe vérifiée seulement côté navigateur | ✅ Corrigé |
| Faible | `window.open(..., "_blank")` sans `noopener` (reverse tabnabbing) | ✅ Corrigé |
| Faible | Dépendances frontend/back vulnérables (starlette, multipart, anyio, idna…) | ✅ Corrigé |

Déjà correct sur `luc` (anciennes notes du dépôt désormais obsolètes) : profil public
sans email, OTP via `secrets`, `requirements.txt` en UTF-8, `debug` piloté par variable,
suppression d'avatar fonctionnelle, routeurs admin/modération opérationnels.

## Détail des correctifs

### 1. JWT : migration `python-jose` → PyJWT
`python-jose` n'est plus maintenu et entraîne `ecdsa`/`rsa`/`pyasn1` (plusieurs CVE).
`core/security.py` utilise désormais **PyJWT** (maintenu). Ajout d'un garde-fou : l'application
refuse de démarrer si `SECRET_KEY` est absente ou trop courte (sinon JWT forgeables).

### 2. Séparation token d'accès / refresh
Les tokens d'accès portent `type:"access"`, les refresh `type:"refresh"`.
`verify_access_token()` rejette un refresh token présenté à une route d'API.

### 3. Limitation de débit (`core/rate_limit.py`)
Fenêtre glissante par IP sur `login` (10/min), `register` (10/min), `verify-email` (10/min)
et `resend-code` (3/5 min). Renvoie `429` + `Retry-After`. Désactivable via `RATE_LIMIT_ENABLED`.
Limite connue : compteur par instance sur un hébergement sans état partagé (Vercel) — brancher
Redis pour un cap global.

### 4. En-têtes de sécurité
- **API** (`core/security_headers.py`) : `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy`, `Permissions-Policy`, CSP stricte (`default-src 'none'`) sur le JSON,
  CSP permissive seulement sur `/docs`.
- **Frontend** (`next.config.ts`) : CSP adaptée (Cloudinary, YouTube, Web3Forms), HSTS,
  anti-clickjacking, `nosniff`, `Permissions-Policy`.

### 5. Contrôle d'accès et fuite de données
`/api/users/search` exige désormais l'authentification. L'inscription ne renvoie plus
le détail technique des erreurs internes.

### 6. Upload d'avatar
Vérification des **octets de signature** (magic bytes) : le contenu doit réellement être
une image JPEG/PNG/GIF/WEBP, indépendamment du `Content-Type` déclaré.

### 7. Mot de passe
`validate_password_strength()` (≥ 8 caractères, une lettre, un chiffre) appliquée côté
serveur à l'inscription **et** au changement de mot de passe.

### 8. CV des candidats (`core/cv_storage.py`, `routers/candidatures.py`)
- **Stockage** : chiffré (AES-256-GCM) dans la base, jamais sur Cloudinary ni dans `/static`.
  Clé : `CV_ENCRYPTION_KEY`, sinon dérivée de `SECRET_KEY`.
- **Accès** : le candidat et l'auteur de l'offre seulement, si ce recruteur est vérifié
  (`peut_recevoir_cv`) ; retirer la vérification coupe l'accès aussitôt. Un admin vérifie un compte
  dans son espace, onglet « Vérifications ». Les autres, admins compris, reçoivent `404`.
- **Fichier** : PDF ou DOCX d'après le contenu réel, 3 Mo max ; macros et PDF contenant du JavaScript
  visible refusés. Ce contrôle n'est pas un antivirus. Le fichier est toujours téléchargé, jamais affiché.
- **Conservation** : effacé après `CV_RETENTION_DAYS` (180 jours), au retrait de la candidature, ou à
  la suppression de l'offre ou du compte. L'effacement par durée se fait au passage suivant sur
  `/api/candidatures` (pas de tâche planifiée).
- Réponses en `Cache-Control: no-store`.

## Tests

Suite `backend/tests/` (38 tests) : authentification & JWT, contrôle d'accès par rôle,
confidentialité & injection SQL, en-têtes de sécurité, rate limiting, upload de fichiers.

```bash
cd backend
pip install -r requirements-dev.txt
pytest                                   # 38 tests
pip-audit -r requirements.txt            # audit dépendances
bandit -r . -x ./tests,./alembic -ll     # analyse statique
```

Intégration continue : `.github/workflows/ci.yml` rejoue tests + audit + bandit
(avec PostgreSQL) et le build du frontend à chaque push et pull request.

## Version hors ligne et données gardées sur l'appareil

`frontend/public/sw.js` n'enregistre que ce qui figure dans ses listes : `PAGES` et `FICHES` (pages publiques)
ainsi que `DONNEES` et `COLLECTIONS` (lectures publiques, champ par champ). L'agenda et les articles sont lus sans session,
pour qu'un contenu en attente de validation, visible par son auteur ou un administrateur, ne reste pas sur l'appareil. Messages, profil, tableaux de bord, candidatures et CV,
forum, témoignages et notifications ne sont jamais gardés, et aucun envoi n'est mis en attente sur l'appareil
(téléphones partagés, cybercafés). Ne jamais ajouter une route personnelle à ces listes.
`frontend/e2e/hors-ligne.spec.ts` contrôle le contenu réel des caches après la visite des pages privées.
La déconnexion efface aussi le jeton de renouvellement, qui restait auparavant dans le navigateur.
