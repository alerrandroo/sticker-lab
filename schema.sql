-- Execute este arquivo no SQL Editor do seu projeto Supabase.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  free_creation_used boolean not null default false,
  vip_expires_at timestamptz,
  vip_permanent boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.vip_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  duration_days integer,
  permanent boolean not null default false,
  max_uses integer not null default 1 check (max_uses > 0),
  used_count integer not null default 0 check (used_count >= 0),
  revoked_at timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  check ((permanent = true and duration_days is null) or (permanent = false and duration_days > 0))
);

create table if not exists public.vip_redemptions (
  id uuid primary key default gen_random_uuid(),
  code_id uuid not null references public.vip_codes(id),
  user_id uuid not null references auth.users(id),
  redeemed_at timestamptz not null default now(),
  unique(code_id,user_id)
);

alter table public.profiles enable row level security;
alter table public.vip_codes enable row level security;
alter table public.vip_redemptions enable row level security;

drop policy if exists "Users can read own profile" on public.profiles;
create policy "Users can read own profile" on public.profiles for select to authenticated using (auth.uid() = id);
-- No client insert/update policies: profile entitlements are changed only by trusted server functions.

create or replace function public.create_profile_for_new_user()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id,email) values(new.id,new.email)
  on conflict(id) do update set email=excluded.email;
  return new;
end; $$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute procedure public.create_profile_for_new_user();

create or replace function public.redeem_vip_code(p_code text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  v_user uuid := auth.uid();
  v_code public.vip_codes%rowtype;
  v_exp timestamptz;
begin
  if v_user is null then raise exception 'Faça login para resgatar.'; end if;
  select * into v_code from public.vip_codes where code=upper(trim(p_code)) for update;
  if not found or v_code.revoked_at is not null or v_code.used_count >= v_code.max_uses then
    raise exception 'CODE_INVALID';
  end if;
  if exists(select 1 from public.vip_redemptions where code_id=v_code.id and user_id=v_user) then
    raise exception 'CODE_ALREADY_USED';
  end if;
  if v_code.permanent then
    update public.profiles set vip_permanent=true where id=v_user;
  else
    select greatest(coalesce(vip_expires_at,now()),now()) + make_interval(days=>v_code.duration_days)
      into v_exp from public.profiles where id=v_user;
    update public.profiles set vip_expires_at=v_exp where id=v_user;
  end if;
  insert into public.vip_redemptions(code_id,user_id) values(v_code.id,v_user);
  update public.vip_codes set used_count=used_count+1 where id=v_code.id;
  return (select jsonb_build_object('vip_permanent',vip_permanent,'vip_expires_at',vip_expires_at)
          from public.profiles where id=v_user);
end; $$;

revoke all on function public.redeem_vip_code(text) from public;
grant execute on function public.redeem_vip_code(text) to authenticated;

-- Admin code table is intentionally inaccessible from browser clients.
revoke all on public.vip_codes from anon, authenticated;
revoke all on public.vip_redemptions from anon, authenticated;
grant select on public.profiles to authenticated;
