"""Envío de códigos de verificación con auditoría en base de datos.

Orden de prioridad para decidir cómo enviar:
  1. Credenciales SMTP en la tabla `correo_config` (si existe fila activa).
  2. Credenciales SMTP del .env (solo si DEV_MODE=false).
  3. Modo consola: imprime el código en la terminal del backend.

Cada envío queda registrado en `correo_envios` (sin el código: ese solo
existe hasheado en `verification_codes`).
"""
import logging
import smtplib
from email.message import EmailMessage

from . import config

log = logging.getLogger("sesamo.email")

SUBJECTS = {
    "signup": "Sésamo — Verifica tu correo",
    "recover": "Sésamo — Código para restablecer tu contraseña",
}


def _db_smtp_config():
    """Lee la configuración SMTP desde la tabla correo_config (fila 1).
    Devuelve None si la tabla no existe, está vacía o la fila está inactiva."""
    try:
        from .db import get_db
        res = get_db().table("correo_config").select("*").eq("id", 1).limit(1).execute()
        row = res.data[0] if res.data else None
        if row and row.get("activo") and row.get("smtp_host"):
            return row
    except Exception as exc:  # tabla inexistente o sin conexión: no es fatal
        log.debug("correo_config no disponible: %s", exc)
    return None


def _log_envio(user_id: str | None, destinatario: str, proposito: str,
               estado: str, error: str | None = None) -> None:
    """Registra el envío en correo_envios. Nunca interrumpe el flujo."""
    try:
        from .db import get_db
        get_db().table("correo_envios").insert({
            "user_id": user_id,
            "destinatario": destinatario,
            "proposito": proposito,
            "estado": estado,
            "error": error,
        }).execute()
    except Exception as exc:
        log.debug("No se pudo registrar el envío en correo_envios: %s", exc)


def _smtp_send(cfg: dict, to_email: str, code: str, purpose: str) -> None:
    msg = EmailMessage()
    msg["Subject"] = SUBJECTS.get(purpose, "Sésamo — Código de verificación")
    msg["From"] = cfg["smtp_from"]
    msg["To"] = to_email
    msg.set_content(
        f"Tu código de verificación es: {code}\n\n"
        f"Caduca en {config.CODE_TTL_MIN} minutos. "
        "Si no solicitaste este código, ignora este mensaje."
    )
    with smtplib.SMTP(cfg["smtp_host"], int(cfg["smtp_port"])) as smtp:
        smtp.starttls()
        if cfg["smtp_user"]:
            smtp.login(cfg["smtp_user"], cfg["smtp_password"])
        smtp.send_message(msg)


def send_code(to_email: str, code: str, purpose: str, user_id: str | None = None) -> None:
    # 1) Credenciales guardadas en la base de datos (tabla correo_config)
    cfg = _db_smtp_config()

    # 2) Si no hay en la base, credenciales del .env (solo fuera de DEV_MODE)
    if cfg is None and not config.DEV_MODE and config.SMTP_HOST:
        cfg = {
            "smtp_host": config.SMTP_HOST, "smtp_port": config.SMTP_PORT,
            "smtp_user": config.SMTP_USER, "smtp_password": config.SMTP_PASSWORD,
            "smtp_from": config.SMTP_FROM,
        }

    # 3) Sin configuración: modo consola (desarrollo)
    if cfg is None:
        log.warning("[DEV] Código %s para %s (%s)", code, to_email, purpose)
        print(f"\n  >>> [DEV] Código de verificación para {to_email} ({purpose}): {code}\n")
        _log_envio(user_id, to_email, purpose, "consola")
        return

    try:
        _smtp_send(cfg, to_email, code, purpose)
        _log_envio(user_id, to_email, purpose, "enviado")
    except Exception as exc:
        log.error("Fallo al enviar correo a %s: %s", to_email, exc)
        _log_envio(user_id, to_email, purpose, "fallido", str(exc))
        # Respaldo en desarrollo: que el flujo no se rompa por el correo
        if config.DEV_MODE:
            print(f"\n  >>> [DEV/fallback] Código para {to_email} ({purpose}): {code}\n")
        else:
            raise
