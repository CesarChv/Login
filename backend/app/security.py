"""Hash de contraseñas, política de contraseñas, JWT y códigos de verificación."""
import hashlib
import hmac
import re
import secrets
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt

from . import config

# Contraseñas filtradas/triviales más comunes: se rechazan siempre.
COMMON_PASSWORDS = {
    "123456", "12345678", "123456789", "1234567890", "password", "password1",
    "contraseña", "contrasena", "qwerty", "qwerty123", "abc123", "111111",
    "letmein", "admin", "welcome", "iloveyou", "000000", "654321", "monkey",
    "dragon", "master", "superman", "p@ssw0rd", "passw0rd", "admin123",
}

USERNAME_RE = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9._-]{2,29})$")


# ---------------- contraseñas ----------------

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def validate_password_policy(password: str, username: str = "", email: str = "") -> list[str]:
    """Devuelve la lista de incumplimientos (vacía si la contraseña es válida)."""
    errors: list[str] = []
    if len(password) < 8:
        errors.append("Debe tener al menos 8 caracteres.")
    if len(password.encode("utf-8")) > 72:
        errors.append("Debe tener como máximo 72 caracteres.")
    if not re.search(r"[A-Z]", password):
        errors.append("Debe incluir al menos una letra mayúscula.")
    if not re.search(r"[a-z]", password):
        errors.append("Debe incluir al menos una letra minúscula.")
    if not re.search(r"[0-9]", password):
        errors.append("Debe incluir al menos un número.")
    if not re.search(r"[^A-Za-z0-9]", password):
        errors.append("Debe incluir al menos un símbolo (por ejemplo ! @ # $ %).")
    if re.search(r"\s", password):
        errors.append("No puede contener espacios.")
    if password.lower() in COMMON_PASSWORDS:
        errors.append("Es una contraseña demasiado común.")
    if username and username.lower() in password.lower():
        errors.append("No puede contener tu nombre de usuario.")
    if email:
        local = email.split("@")[0].lower()
        if len(local) >= 3 and local in password.lower():
            errors.append("No puede contener tu correo electrónico.")
    return errors


def validate_username(username: str) -> list[str]:
    errors: list[str] = []
    if not USERNAME_RE.match(username):
        errors.append(
            "El usuario debe tener de 3 a 30 caracteres, empezar con letra o número "
            "y solo puede usar letras, números, punto, guion y guion bajo."
        )
    return errors


# ---------------- JWT ----------------

def create_token(user_id: str, purpose: str = "access", expires_min: int | None = None) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "purpose": purpose,
        "iat": now,
        "exp": now + timedelta(minutes=expires_min or config.JWT_EXPIRES_MIN),
    }
    return jwt.encode(payload, config.JWT_SECRET, algorithm=config.JWT_ALGORITHM)


def decode_token(token: str, expected_purpose: str = "access") -> dict | None:
    try:
        payload = jwt.decode(token, config.JWT_SECRET, algorithms=[config.JWT_ALGORITHM])
    except jwt.PyJWTError:
        return None
    if payload.get("purpose") != expected_purpose:
        return None
    return payload


# ---------------- códigos de verificación ----------------

def generate_code() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def hash_code(code: str) -> str:
    return hmac.new(config.JWT_SECRET.encode("utf-8"), code.encode("utf-8"), hashlib.sha256).hexdigest()


def codes_match(code: str, code_hash: str) -> bool:
    return hmac.compare_digest(hash_code(code), code_hash)
