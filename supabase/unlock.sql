-- Uso de soporte: desbloquear manualmente una cuenta bloqueada
-- por exceso de intentos fallidos. Reemplaza el username exacto.
update public.app_users
set is_locked = false,
    failed_attempts = 0,
    locked_at = null
where username = 'NombreDeUsuarioExacto';
