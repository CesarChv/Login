-- ============================================================
-- Sésamo — Servicio de logs del sistema
-- Ejecutar en Supabase: SQL Editor > New query > pegar y Run
-- ============================================================

create table if not exists public.logs_sistema (
  id         bigint generated always as identity primary key,
  nivel      text not null check (nivel in ('info', 'warning', 'error')),
  evento     text not null,        -- ej: cuenta_creada, cuenta_bloqueada, error_servidor
  mensaje    text not null,
  user_id    uuid references public.app_users (id) on delete set null,
  ip_address text,
  datos      jsonb,                -- contexto extra opcional (sin datos sensibles)
  created_at timestamptz not null default now()
);

create index if not exists logs_sistema_fecha_idx on public.logs_sistema (created_at desc);
create index if not exists logs_sistema_nivel_idx on public.logs_sistema (nivel, created_at desc);
create index if not exists logs_sistema_evento_idx on public.logs_sistema (evento, created_at desc);

-- Solo el backend (service key) puede leer/escribir
alter table public.logs_sistema enable row level security;

-- ---------- Consultas útiles ----------
-- Últimos errores:
--   select * from logs_sistema where nivel = 'error' order by created_at desc limit 50;
-- Cuentas bloqueadas recientemente:
--   select * from logs_sistema where evento = 'cuenta_bloqueada' order by created_at desc;
-- Actividad de un usuario:
--   select * from logs_sistema where user_id = 'UUID-DEL-USUARIO' order by created_at desc;
