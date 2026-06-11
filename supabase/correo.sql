-- ============================================================
-- Sésamo — Configuración y auditoría de correo
-- Ejecutar en Supabase: SQL Editor > New query > pegar y Run
-- (es una migración nueva, no afecta a las tablas existentes)
-- ============================================================

-- ---------- Configuración SMTP (una sola fila, id = 1) ----------
create table if not exists public.correo_config (
  id            smallint primary key default 1 check (id = 1),
  smtp_host     text not null,
  smtp_port     integer not null default 587,
  smtp_user     text not null,
  smtp_password text not null,
  smtp_from     text not null,
  activo        boolean not null default true,
  updated_at    timestamptz not null default now()
);

-- ---------- Auditoría de correos enviados ----------
-- Nota: aquí NUNCA se guarda el código de verificación, solo el envío.
create table if not exists public.correo_envios (
  id           bigint generated always as identity primary key,
  user_id      uuid references public.app_users (id) on delete set null,
  destinatario text not null,
  proposito    text not null,             -- signup | recover
  estado       text not null,             -- enviado | fallido | consola
  error        text,
  created_at   timestamptz not null default now()
);

create index if not exists correo_envios_user_idx on public.correo_envios (user_id, created_at desc);

-- ---------- Seguridad: RLS (solo el backend con service key accede) ----------
alter table public.correo_config enable row level security;
alter table public.correo_envios enable row level security;

-- updated_at automático en la configuración
drop trigger if exists correo_config_touch on public.correo_config;
create trigger correo_config_touch
  before update on public.correo_config
  for each row execute function public.touch_updated_at();

-- ---------- Ejemplo: activar Gmail (descomenta y completa) ----------
-- insert into public.correo_config (smtp_host, smtp_port, smtp_user, smtp_password, smtp_from)
-- values ('smtp.gmail.com', 587, 'tucorreo@gmail.com', 'tu-app-password-16-letras', 'tucorreo@gmail.com')
-- on conflict (id) do update set
--   smtp_host = excluded.smtp_host,
--   smtp_port = excluded.smtp_port,
--   smtp_user = excluded.smtp_user,
--   smtp_password = excluded.smtp_password,
--   smtp_from = excluded.smtp_from,
--   activo = true;
