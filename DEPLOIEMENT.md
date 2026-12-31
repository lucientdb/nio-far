# Déployer une version de test de Nio-Far sur Vercel (gratuit)

Tout tourne sur **Vercel**, avec deux projets créés à partir du même dépôt GitHub :

| Projet Vercel | Dossier (Root Directory) | Rôle |
|---|---|---|
| `nio-far-api` | `backend` | API FastAPI (détectée automatiquement par Vercel) |
| `nio-far` | `frontend` | Site Next.js, qui relaie `/api/*` vers `nio-far-api` |

Services gratuits à côté : **Supabase** (base PostgreSQL, déjà utilisée), **Cloudinary** (photos de profil, car le disque de Vercel est en lecture seule) et, en option, **Brevo** (emails de vérification).

## 1. Base de données (Supabase)

1. Supabase → ton projet → **Connect** → onglet **Transaction pooler** (port 6543), adapté aux fonctions Vercel.
2. Copie l'URL : `postgresql://postgres.xxxxxx:MOT_DE_PASSE@aws-0-....pooler.supabase.com:6543/postgres`
3. Depuis ton PC, avec cette URL dans `backend/.env`, prépare la base une fois :
   ```bash
   cd backend
   pip install -r requirements.txt
   python init_db.py                                 # crée ou met à jour les tables
   python create_admin.py ton.email@exemple.com MotDePasse   # compte admin
   ```

## 2. Backend (projet `nio-far-api`)

Vercel → **Add New → Project** → dépôt `nio-far` → **Root Directory : `backend`** → Framework : FastAPI (détecté).

Variables d'environnement :

| Nom | Valeur |
|---|---|
| `DATABASE_URL` | URL du Transaction pooler (étape 1) |
| `SECRET_KEY` | une longue chaîne aléatoire (`python -c "import secrets; print(secrets.token_hex(32))"`) |
| `EMAIL_VERIFICATION_REQUIRED` | `false` (pas de code email pour les testeurs) |
| `FRONTEND_ORIGINS` | l'adresse du site, ex. `https://nio-far.vercel.app` |
| `CV_ENCRYPTION_KEY` | une autre longue chaîne aléatoire, pour chiffrer les CV. La garder en lieu sûr et ne plus la changer : les CV déjà déposés deviendraient illisibles |
| `CV_RETENTION_DAYS` | facultatif, `180` par défaut : jours avant effacement d'un CV |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | depuis cloudinary.com (sinon l'envoi de photo de profil est désactivé) |

Déploie, puis vérifie `https://<adresse-api>/health` → `{"status":"ok"}`.

## 3. Frontend (projet `nio-far`)

Vercel → **Add New → Project** → même dépôt → **Root Directory : `frontend`** → Framework : Next.js.

| Nom | Valeur |
|---|---|
| `BACKEND_URL` | l'adresse du projet API, ex. `https://nio-far-api.vercel.app` |

Ne mets pas `NEXT_PUBLIC_API_URL`. Déploie : le lien obtenu est celui à envoyer aux testeurs.
Si tu modifies `BACKEND_URL`, redéploie le frontend (la valeur est lue au moment de la construction).

## 4. Emails de vérification (optionnel)

Pour remettre les codes par email : compte gratuit sur brevo.com, vérifie ton adresse dans **Senders**, crée une clé API, puis sur `nio-far-api` : `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` et `EMAIL_VERIFICATION_REQUIRED=true`.

## 5. Mises à jour

Chaque `git push` sur la branche choisie redéploie automatiquement les deux projets.

Si une version ajoute des tables (dossier `backend/alembic/versions`), relance `python init_db.py`
avec l'URL de la base **avant** de déployer : Vercel ne le fait pas.

---

Alternative : le dossier contient aussi `render.yaml` si tu préfères un jour héberger l'API sur Render.

## 6. Tenir la charge (beaucoup de visiteurs en même temps)

Ce qui est déjà en place dans le code :

- **Cache CDN** : les lectures publiques des visiteurs non connectés (stats, posts, offres,
  podcasts, témoignages…) sont gardées 15 s par le CDN de Vercel (`core/cache.py`). Les
  personnes connectées reçoivent toujours des données fraîches. Durée réglable avec
  `CDN_CACHE_SECONDS` (0 = désactivé).
- **File d'attente** : chaque instance traite au plus autant de requêtes que de connexions à
  la base (`core/concurrency.py`) ; au-delà, les requêtes patientent puis reçoivent un 503.
  Réglages : `DB_POOL_SIZE` (5), `DB_MAX_OVERFLOW` (5), `REQUEST_QUEUE_TIMEOUT` (20 s).
- **Requêtes optimisées** : stats en une seule requête SQL, listes de posts sans requêtes N+1.

Le réglage qui compte le plus : **mettre l'API dans la même région que la base**.
Chaque requête SQL fait un aller-retour entre la fonction Vercel et Supabase ; si elles sont
sur deux continents, chaque page attend des centaines de millisecondes en plus.
Supabase → Project Settings → General → Region ; puis Vercel → projet API → Settings →
Functions → Function Region : choisir la région la plus proche, et redéployer.
