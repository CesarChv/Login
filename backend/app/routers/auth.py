"""Endpoints de autenticación: registro, login con bloqueo por intentos,
verificación por código y recuperación de cuenta."""
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Header, HTTPException, Request

from .. import config, emailer, logger, security
from ..db import get_db
from ..schemas import (
    ForgotIn, LoginIn, RegisterIn, ResendIn, ResetIn, TokenOut, UserOut, VerifyIn,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])

GENERIC_LOGIN_ERROR = "Usuario o contraseña incorrectos."
GENERIC_FORGOT_MSG = (
    "Si existe una cuenta con ese correo, enviaremos un código de recuperación."
)


# ---------------- helpers ----------------

def _user_out(u: dict) -> UserOut:
    return UserOut(
        id=u["id"], username=u["username"], email=u["email"],
        full_name=u["full_name"], email_verified=u["email_verified"],
    )


def _find_by_username_ci(db, username: str) -> dict | None:
    res = db.table("app_users").select("*").ilike("username", username).limit(1).execute()
    return res.data[0] if res.data else None


def _find_by_email(db, email: str) -> dict | None:
    res = db.table("app_users").select("*").ilike("email", email).limit(1).execute()
    return res.data[0] if res.data else None


def _log_attempt(db, user_id: str | None, username_input: str, success: bool,
                 reason: str, ip: str | None) -> None:
    db.table("login_attempts").insert({
        "user_id": user_id,
        "username_input": username_input,
        "success": success,
        "reason": reason,
        "ip_address": ip,
    }).execute()


def _register_failure(db, user: dict, username_input: str, reason: str, ip: str | None):
    """Suma un intento fallido; bloquea la cuenta al llegar al límite."""
    attempts = user["failed_attempts"] + 1
    patch: dict = {"failed_attempts": attempts}
    locked_now = attempts >= config.MAX_LOGIN_ATTEMPTS
    if locked_now:
        patch.update({"is_locked": True, "locked_at": datetime.now(timezone.utc).isoformat()})
    db.table("app_users").update(patch).eq("id", user["id"]).execute()
    _log_attempt(db, user["id"], username_input, False, reason, ip)

    if locked_now:
        logger.warning("cuenta_bloqueada",
                       f"La cuenta '{user['username']}' se bloqueó tras {attempts} intentos fallidos.",
                       user_id=user["id"], ip=ip, datos={"motivo_ultimo_intento": reason})
        raise HTTPException(status_code=423, detail=config.SUPPORT_MESSAGE)
    remaining = config.MAX_LOGIN_ATTEMPTS - attempts
    raise HTTPException(
        status_code=401,
        detail=f"{GENERIC_LOGIN_ERROR} Te quedan {remaining} intento(s) antes de que la cuenta se bloquee.",
    )


def _issue_code(db, user: dict, purpose: str) -> None:
    """Invalida códigos previos, genera uno nuevo y lo envía por correo."""
    db.table("verification_codes").update({"used": True}) \
        .eq("user_id", user["id"]).eq("purpose", purpose).eq("used", False).execute()
    code = security.generate_code()
    expires = datetime.now(timezone.utc) + timedelta(minutes=config.CODE_TTL_MIN)
    db.table("verification_codes").insert({
        "user_id": user["id"],
        "purpose": purpose,
        "code_hash": security.hash_code(code),
        "expires_at": expires.isoformat(),
    }).execute()
    emailer.send_code(user["email"], code, purpose, user_id=user["id"])


def _check_code(db, user: dict, purpose: str, code: str) -> None:
    """Valida el código vigente; controla caducidad y máximo de intentos."""
    res = db.table("verification_codes").select("*") \
        .eq("user_id", user["id"]).eq("purpose", purpose).eq("used", False) \
        .order("created_at", desc=True).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=400, detail="No hay un código activo. Solicita uno nuevo.")
    vc = res.data[0]

    expires = datetime.fromisoformat(vc["expires_at"].replace("Z", "+00:00"))
    if datetime.now(timezone.utc) > expires:
        raise HTTPException(status_code=400, detail="El código ha caducado. Solicita uno nuevo.")
    if vc["attempts"] >= config.MAX_CODE_ATTEMPTS:
        raise HTTPException(status_code=400, detail="Demasiados intentos con este código. Solicita uno nuevo.")

    if not security.codes_match(code, vc["code_hash"]):
        db.table("verification_codes").update({"attempts": vc["attempts"] + 1}) \
            .eq("id", vc["id"]).execute()
        raise HTTPException(status_code=400, detail="Código incorrecto. Inténtalo de nuevo.")

    db.table("verification_codes").update({"used": True}).eq("id", vc["id"]).execute()


# ---------------- endpoints ----------------

@router.post("/register", status_code=201)
def register(body: RegisterIn, request: Request):
    db = get_db()

    errors = security.validate_username(body.username)
    errors += security.validate_password_policy(body.password, body.username, str(body.email))
    if errors:
        raise HTTPException(status_code=422, detail=errors)

    if _find_by_username_ci(db, body.username):
        raise HTTPException(status_code=409, detail="Ese nombre de usuario ya está en uso.")
    if _find_by_email(db, str(body.email)):
        raise HTTPException(status_code=409, detail="Ya existe una cuenta con ese correo.")

    res = db.table("app_users").insert({
        "username": body.username,
        "email": str(body.email).lower(),
        "full_name": body.full_name,
        "password_hash": security.hash_password(body.password),
    }).execute()
    user = res.data[0]

    _issue_code(db, user, "signup")
    logger.info("cuenta_creada", f"Se registró la cuenta '{user['username']}'.",
                user_id=user["id"], ip=request.client.host if request.client else None)
    return {"message": "Cuenta creada. Te enviamos un código para verificar tu correo.",
            "email": user["email"]}


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, request: Request):
    db = get_db()
    ip = request.client.host if request.client else None

    user = _find_by_username_ci(db, body.username)
    if user is None:
        _log_attempt(db, None, body.username, False, "not_found", ip)
        # Mensaje genérico: no revelamos si el usuario existe (anti-enumeración)
        raise HTTPException(status_code=401, detail=GENERIC_LOGIN_ERROR)

    if user["is_locked"]:
        _log_attempt(db, user["id"], body.username, False, "locked", ip)
        raise HTTPException(status_code=423, detail=config.SUPPORT_MESSAGE)

    # Username sensible a mayúsculas/minúsculas: "Cesar" != "cesar"
    if user["username"] != body.username:
        _register_failure(db, user, body.username, "case_mismatch", ip)

    if not security.verify_password(body.password, user["password_hash"]):
        _register_failure(db, user, body.username, "bad_password", ip)

    if not user["email_verified"]:
        _issue_code(db, user, "signup")
        raise HTTPException(
            status_code=403,
            detail="Debes verificar tu correo. Te enviamos un nuevo código.",
        )

    db.table("app_users").update({"failed_attempts": 0}).eq("id", user["id"]).execute()
    _log_attempt(db, user["id"], body.username, True, "ok", ip)

    return TokenOut(access_token=security.create_token(user["id"]), user=_user_out(user))


@router.post("/verify", response_model=None)
def verify(body: VerifyIn):
    db = get_db()
    user = _find_by_email(db, str(body.email))
    if user is None:
        raise HTTPException(status_code=400, detail="Código incorrecto. Inténtalo de nuevo.")

    _check_code(db, user, body.purpose, body.code)

    if body.purpose == "signup":
        db.table("app_users").update({"email_verified": True}).eq("id", user["id"]).execute()
        logger.info("correo_verificado", f"'{user['username']}' verificó su correo.",
                    user_id=user["id"])
        return {"message": "Correo verificado. Ya puedes iniciar sesión."}

    # recover: token de un solo uso (15 min) para autorizar el cambio de contraseña
    reset_token = security.create_token(user["id"], purpose="reset", expires_min=15)
    return {"message": "Código correcto.", "reset_token": reset_token}


@router.post("/resend")
def resend(body: ResendIn):
    db = get_db()
    user = _find_by_email(db, str(body.email))
    if user is not None:
        _issue_code(db, user, body.purpose)
    return {"message": "Si existe una cuenta con ese correo, enviamos un nuevo código."}


@router.post("/forgot")
def forgot(body: ForgotIn):
    db = get_db()
    user = _find_by_email(db, str(body.email))
    if user is not None:
        _issue_code(db, user, "recover")
    # Respuesta idéntica exista o no la cuenta (anti-enumeración)
    return {"message": GENERIC_FORGOT_MSG}


@router.post("/reset")
def reset(body: ResetIn):
    db = get_db()
    payload = security.decode_token(body.reset_token, expected_purpose="reset")
    if payload is None:
        raise HTTPException(status_code=401, detail="El enlace de recuperación no es válido o caducó.")

    res = db.table("app_users").select("*").eq("id", payload["sub"]).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=401, detail="El enlace de recuperación no es válido o caducó.")
    user = res.data[0]

    errors = security.validate_password_policy(body.new_password, user["username"], user["email"])
    if security.verify_password(body.new_password, user["password_hash"]):
        errors.append("La nueva contraseña no puede ser igual a la anterior.")
    if errors:
        raise HTTPException(status_code=422, detail=errors)

    # Restablecer por correo demuestra control de la cuenta: también desbloquea.
    db.table("app_users").update({
        "password_hash": security.hash_password(body.new_password),
        "failed_attempts": 0,
        "is_locked": False,
        "locked_at": None,
        "email_verified": True,
    }).eq("id", user["id"]).execute()

    logger.info("contrasena_restablecida",
                f"'{user['username']}' restableció su contraseña (cuenta desbloqueada).",
                user_id=user["id"])
    return {"message": "Contraseña restablecida. Inicia sesión con tus nuevas credenciales."}


@router.get("/me", response_model=UserOut)
def me(authorization: str = Header(default="")):
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="No autenticado.")
    payload = security.decode_token(authorization.removeprefix("Bearer ").strip())
    if payload is None:
        raise HTTPException(status_code=401, detail="Sesión no válida o caducada.")

    db = get_db()
    res = db.table("app_users").select("*").eq("id", payload["sub"]).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=401, detail="Sesión no válida o caducada.")
    return _user_out(res.data[0])
