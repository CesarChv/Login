"""Servicio de logs: escribe eventos del sistema en la tabla logs_sistema
de Supabase, además de la consola local.

Reglas:
- Nunca interrumpe el flujo principal (si la tabla no existe o falla la
  conexión, el evento solo queda en la consola).
- Nunca registrar datos sensibles: ni contraseñas, ni códigos, ni tokens.
"""
import logging

log = logging.getLogger("sesamo.eventos")


def registrar(nivel: str, evento: str, mensaje: str,
              user_id: str | None = None, ip: str | None = None,
              datos: dict | None = None) -> None:
    getattr(log, nivel if nivel in ("info", "warning", "error") else "info")(
        "[%s] %s", evento, mensaje
    )
    try:
        from .db import get_db
        get_db().table("logs_sistema").insert({
            "nivel": nivel,
            "evento": evento,
            "mensaje": mensaje,
            "user_id": user_id,
            "ip_address": ip,
            "datos": datos,
        }).execute()
    except Exception as exc:
        log.debug("No se pudo escribir en logs_sistema: %s", exc)


def info(evento: str, mensaje: str, **kw) -> None:
    registrar("info", evento, mensaje, **kw)


def warning(evento: str, mensaje: str, **kw) -> None:
    registrar("warning", evento, mensaje, **kw)


def error(evento: str, mensaje: str, **kw) -> None:
    registrar("error", evento, mensaje, **kw)
