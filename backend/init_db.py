"""
Prépare la base de données au démarrage.

- Base vide (nouveau projet Supabase, base de test...) : crée toutes les tables
  à partir des modèles puis marque la base comme à jour pour Alembic
  (l'historique des migrations ne peut pas être rejoué proprement sur une base neuve).
- Base existante : applique les migrations Alembic manquantes.

Usage : python init_db.py
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

from database import Base, engine
import models  # noqa: F401  (enregistre tous les modèles)

ALEMBIC_INI = Path(__file__).parent / "alembic.ini"


def main() -> None:
    cfg = Config(str(ALEMBIC_INI))
    cfg.set_main_option("script_location", str(Path(__file__).parent / "alembic"))
    tables = set(inspect(engine).get_table_names())

    if "users" not in tables:
        print("Base vide : création des tables à partir des modèles...")
        Base.metadata.create_all(bind=engine)
        command.stamp(cfg, "head")
        print("Tables créées.")
    else:
        print("Base existante : application des migrations...")
        command.upgrade(cfg, "head")
    print("Base de données prête.")


if __name__ == "__main__":
    main()
