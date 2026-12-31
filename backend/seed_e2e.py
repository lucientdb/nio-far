"""Crée les comptes de test utilisés par les tests end-to-end (Playwright).

Usage : python seed_e2e.py    (après python init_db.py)
Idempotent : ne recrée pas un compte déjà présent.
"""
from database import SessionLocal
from models.user import User, UserRole
from core.security import hash_password

ACCOUNTS = [
    ("alice@example.com", UserRole.user, "Password123"),
    ("admin@example.com", UserRole.admin, "Password123"),
]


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
        print("Comptes e2e prêts.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
