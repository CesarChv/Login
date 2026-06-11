"""Cliente de Supabase (singleton). Usa la service_role key, que ignora RLS;
por eso las tablas tienen RLS activado sin políticas: solo el backend accede."""
from functools import lru_cache

from supabase import Client, create_client

from . import config


@lru_cache(maxsize=1)
def get_db() -> Client:
    if not config.SUPABASE_URL or not config.SUPABASE_SERVICE_KEY:
        raise RuntimeError(
            "Faltan SUPABASE_URL / SUPABASE_SERVICE_KEY. "
            "Copia backend/.env.example a backend/.env y completa los valores."
        )
    return create_client(config.SUPABASE_URL, config.SUPABASE_SERVICE_KEY)
