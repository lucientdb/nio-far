from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker
from dotenv import load_dotenv
import os

# Charge les variables du fichier .env automatiquement
load_dotenv()

# Récupère l'URL de connexion PostgreSQL depuis le fichier .env
# Format : postgresql://user:password@host:port/dbname
DATABASE_URL = os.getenv("DATABASE_URL")

# Le moteur SQLAlchemy : c'est lui qui gère la connexion réelle à PostgreSQL.
# - pool_pre_ping : évite les erreurs quand Supabase ferme une connexion restée inactive
# - pool_size / max_overflow : connexions gardées ouvertes par instance. Sur Vercel, chaque
#   instance a son propre pool : on reste modeste pour ne pas saturer le pooler Supabase
#   (port 6543) quand beaucoup d'instances tournent en même temps.
# - pool_timeout : une requête attend au plus 10 s une connexion libre au lieu de bloquer.
POOL_SIZE = int(os.getenv("DB_POOL_SIZE", "5"))
MAX_OVERFLOW = int(os.getenv("DB_MAX_OVERFLOW", "5"))
# Nombre maximal de connexions ouvertes par instance : sert aussi à limiter le nombre de
# requêtes traitées en même temps (voir core/concurrency.py)
MAX_CONNECTIONS = POOL_SIZE + MAX_OVERFLOW

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=300,
    pool_size=POOL_SIZE,
    max_overflow=MAX_OVERFLOW,
    pool_timeout=int(os.getenv("DB_POOL_TIMEOUT", "10")),
)

# SessionLocal : chaque requête HTTP aura sa propre session de BDD
# On ne partage pas de session entre requêtes pour éviter les conflits
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# Base : toutes nos classes de modèles (User, Post, etc.) en hériteront
# C'est ce qui permet à SQLAlchemy de créer les tables correspondantes
Base = declarative_base()

# Dépendance FastAPI : fournit une session BDD à chaque route qui en a besoin
# Elle ouvre la session, donne la main à la route, puis ferme proprement
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
