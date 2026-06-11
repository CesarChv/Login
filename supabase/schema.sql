-- ============================================================
-- Sésamo — Esquema de autenticación
-- Ejecutar en Supabase: SQL Editor > New query > pegar y Run
-- ============================================================

-- ---------- Usuarios ----------
create table if not exists public.app_users (
  id              uuid primary key default gen_random_uuid(),
  username        text not null,                 -- sensible a mayúsculas/minúsculas
  email           text not null,
  full_name       text not null,
  password_hash   text not null,
  email_verified  boolean not null default false,
  failed_attempts integer not null default 0,
  is_locked       boolean not null default false,
  locked_at       timestamptz,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Username único exacto (case-sensitive)...
create unique index if not exists app_users_username_exact on public.app_users (username);
-- ...y además único ignorando mayúsculas, para que no existan "Cesar" y "cesar" a la vez
create unique index if not exists app_users_username_ci on public.app_users (lower(username));
-- Email único ignorando mayúsculas
create unique index if not exists app_users_email_ci on public.app_users (lower(email));

-- ---------- Auditoría de intentos de inicio de sesión ----------
create table if not exists public.login_attempts (
  id             bigint generated always as identity primary key,
  user_id        uuid references public.app_users (id) on delete cascade,
  username_input text not null,
  success        boolean not null,
  reason         text,            -- ok | bad_password | case_mismatch | not_found | locked
  ip_address     text,
  created_at     timestamptz not null default now()
);

create index if not exists login_attempts_user_idx on public.login_attempts (user_id, created_at desc);

-- ---------- Códigos de verificación (registro y recuperación) ----------
create table if not exists public.verification_codes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.app_users (id) on delete cascade,
  purpose    text not null check (purpose in ('signup', 'recover')),
  code_hash  text not null,
  attempts   integer not null default 0,
  used       boolean not null default false,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists verification_codes_user_idx on public.verification_codes (user_id, purpose, created_at desc);

-- ---------- Seguridad: RLS ----------
-- El backend usa la service_role key (que ignora RLS). Activamos RLS sin
-- políticas para que la anon key NO pueda leer ni escribir estas tablas.
alter table public.app_users          enable row level security;
alter table public.login_attempts     enable row level security;
alter table public.verification_codes enable row level security;

-- ---------- updated_at automático ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists app_users_touch on public.app_users;
create trigger app_users_touch
  before update on public.app_users
  for each row execute function public.touch_updated_at();
