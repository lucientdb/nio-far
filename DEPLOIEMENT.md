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

---

Alternative : le dossier contient aussi `render.yaml` si tu préfères un jour héberger l'API sur Render.
