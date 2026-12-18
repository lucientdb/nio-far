# Déployer une version de test de Nio-Far (gratuit)

Architecture retenue, 100 % gratuite :

| Partie | Hébergeur | Pourquoi |
|---|---|---|
| Frontend Next.js | **Vercel** (plan Hobby) | Fait par les créateurs de Next.js, déploiement en 2 clics, HTTPS inclus. |
| Backend FastAPI | **Render** (Free web service) | Lance Python/uvicorn sans configuration, déploiement depuis GitHub. |
| Base PostgreSQL | **Supabase** (déjà utilisé) | Rien à changer. |
| Photos de profil | **Cloudinary** (gratuit) | Le disque de Render gratuit est effacé à chaque redémarrage. |
| Emails (optionnel) | **Brevo** (300/jour gratuits) | Render gratuit bloque le SMTP ; Brevo passe par une API HTTP. |

Limites à connaître pour une version de test :
- Render gratuit **s'endort après 15 min sans visite**. La première requête suivante prend environ **1 minute** : c'est normal, il suffit d'attendre.
- Supabase gratuit met le projet **en pause après 7 jours sans activité** (on le relance depuis le tableau de bord).

---

## 1. Base de données (Supabase)

1. Supabase → ton projet → bouton **Connect** → onglet **Session pooler**.
2. Copie l'URL. Elle ressemble à :
   `postgresql://postgres.xxxxxx:MOT_DE_PASSE@aws-0-eu-west-3.pooler.supabase.com:5432/postgres`

> Utilise bien le **Session pooler** et pas « Direct connection » : la connexion directe de Supabase est en IPv6 et Render ne sait pas la joindre.

Au démarrage, le backend lance `init_db.py` : sur une base vide il crée toutes les tables, sur ta base existante il applique les migrations manquantes.

## 2. Backend (Render)

1. Crée un compte sur https://render.com avec ton GitHub.
2. **New → Blueprint**, choisis le dépôt `nio-far` et la branche à déployer. Render lit `render.yaml`.
3. Remplis les variables demandées :
   - `DATABASE_URL` : l'URL du Session pooler (étape 1).
   - `FRONTEND_ORIGINS` : laisse vide pour l'instant, tu la rempliras à l'étape 3.
   - `CLOUDINARY_*` : depuis https://cloudinary.com (Dashboard → API Keys).
   - `BREVO_*` : facultatif (voir étape 4).
4. Clique **Apply**. Au bout de quelques minutes, ton API est en ligne, par exemple `https://nio-far-api.onrender.com`. Vérifie `https://nio-far-api.onrender.com/health` → `{"status":"ok"}`.
5. Crée ton compte admin depuis ton PC (le terminal en ligne de Render est payant), avec la même `DATABASE_URL` dans `backend/.env` :
   ```bash
   cd backend
   python create_admin.py ton.email@exemple.com UnMotDePasseSolide
   ```

## 3. Frontend (Vercel)

1. Crée un compte sur https://vercel.com avec ton GitHub.
2. **Add New → Project**, importe `nio-far`, choisis la branche.
3. **Root Directory** : `frontend`.
4. Variable d'environnement : `BACKEND_URL` = l'adresse Render (ex. `https://nio-far-api.onrender.com`).
   Ne mets **pas** `NEXT_PUBLIC_API_URL` : le navigateur passe par Vercel, qui relaie vers Render (pas de problème de CORS).
5. **Deploy**. Tu obtiens un lien du type `https://nio-far.vercel.app` : c'est celui à envoyer aux testeurs.
6. Retourne sur Render et mets ce lien dans `FRONTEND_ORIGINS`.

> Si tu changes `BACKEND_URL`, refais un déploiement sur Vercel (l'adresse est lue au moment de la construction).

## 4. Emails de vérification

Par défaut `render.yaml` met `EMAIL_VERIFICATION_REQUIRED=false` : les testeurs créent leur compte et sont connectés directement, sans code par email. C'est le plus simple pour une version de test.

Pour activer les codes par email :
1. Compte gratuit sur https://www.brevo.com → **Senders** → ajoute et vérifie ton adresse (ex. ton Gmail).
2. **SMTP & API → API Keys** → crée une clé.
3. Sur Render : `BREVO_API_KEY`, `BREVO_SENDER_EMAIL` (l'adresse vérifiée) et `EMAIL_VERIFICATION_REQUIRED=true`.

## 5. Mettre à jour le site

Chaque `git push` sur la branche choisie redéploie automatiquement Render et Vercel.
