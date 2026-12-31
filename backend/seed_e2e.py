"""Crée les comptes et contenus de test utilisés par les tests end-to-end (Playwright).

Usage : python seed_e2e.py    (après python init_db.py)
Idempotent : ne recrée pas un compte ou un contenu déjà présent.
"""
from datetime import datetime, timedelta, timezone

from database import SessionLocal
from models import AnnuaireService, Article, Evenement, Job
from models.user import User, UserRole
from core.security import hash_password

ACCOUNTS = [
    ("alice@example.com", UserRole.user, "Password123"),
    ("admin@example.com", UserRole.admin, "Password123"),
    ("ong@example.com", UserRole.ong, "Password123"),
    ("recruteur@example.com", UserRole.entreprise, "Password123"),
]


def _contenus(db) -> None:
    if db.query(Evenement).first():
        return
    admin = db.query(User).filter(User.email == "admin@example.com").one()
    debut = datetime.now(timezone.utc) + timedelta(days=10)
    db.add_all([
        Evenement(
            titre="Atelier de langue des signes", description="Initiation ouverte à tous.",
            categorie="atelier", debut=debut, fin=debut + timedelta(hours=2), ville="Thiès",
            organisateur="Association de test", accessibilite="lsf,fauteuil", statut="publie", user_id=admin.id,
        ),
        Article(
            titre="Comprendre la rééducation", resume="Ce qu'il faut savoir avant de commencer.",
            contenu="## Les étapes\n\n- Premier rendez-vous\n- Suivi\n\nLe suivi est **régulier**.",
            categorie="sante", statut="publie", publie_le=datetime.now(timezone.utc), user_id=admin.id,
        ),
        Job(titre="Aide en rééducation", entreprise="Clinique de test", description="Poste à Dakar.",
            lieu="Dakar", type_contrat="CDD", user_id=admin.id),
    ])
    db.commit()


def main() -> None:
    db = SessionLocal()
    try:
        for email, role, pw in ACCOUNTS:
            if db.query(User).filter(User.email == email).first():
                continue
            db.add(User(
                nom="Test", prenom="E2E", email=email,
                mot_de_passe=hash_password(pw), role=role,
                est_actif=True, email_verified=True,
                is_verified=role in (UserRole.expert, UserRole.admin),
            ))
        db.commit()
        recruteur = db.query(User).filter(User.email == "recruteur@example.com").one()
        if not db.query(Job).filter(Job.user_id == recruteur.id).first():
            db.add(Job(titre="Assistant administratif E2E", entreprise="Entreprise E2E",
                       description="Offre de test.", lieu="Dakar", type_contrat="CDI", user_id=recruteur.id))
        # Contenus publics lus par les tests hors ligne
        if not db.query(AnnuaireService).filter(AnnuaireService.nom == "Service E2E").first():
            db.add(AnnuaireService(
                nom="Service E2E", categorie="sante", description="Fiche de test hors ligne", villes="Dakar",
            ))
        if not db.query(Job).filter(Job.titre == "Offre E2E").first():
            auteur = db.query(User).filter(User.email == "admin@example.com").one()
            db.add(Job(titre="Offre E2E", entreprise="Entreprise E2E", description="Offre de test", user_id=auteur.id))
        db.commit()
        _contenus(db)
        print("Comptes et contenus e2e prêts.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
