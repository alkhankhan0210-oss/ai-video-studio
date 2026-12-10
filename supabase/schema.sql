begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user', 'admin')),
  credits integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 3 and 1000),
  model text not null,
  aspect_ratio text not null default '1280:720',
  duration_seconds integer not null default 5,
  runway_task_id text,
  status text not null default 'PENDING',
  output_url text,
  thumbnail_url text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Add columns safely when upgrading an existing generations table.
alter table public.generations
  add column if not exists aspect_ratio text default '1280:720',
  add column if not exists duration_seconds integer default 5,
  add column if not exists runway_task_id text,
  add column if not exists thumbnail_url text,
  add column if not exists error text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Migrate legacy column names and make them optional so new inserts do not need them.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='generations' and column_name='ratio') then
    execute 'update public.generations set aspect_ratio = coalesce(aspect_ratio, ratio) where aspect_ratio is null';
    execute 'alter table public.generations alter column ratio drop not null';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='generations' and column_name='duration') then
    execute 'update public.generations set duration_seconds = coalesce(duration_seconds, duration) where duration_seconds is null';
    execute 'alter table public.generations alter column duration drop not null';
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='generations' and column_name='provider_task_id') then
    execute 'update public.generations set runway_task_id = coalesce(runway_task_id, provider_task_id) where runway_task_id is null';
    execute 'alter table public.generations alter column provider_task_id drop not null';
  end if;
end;
$$;

-- Normalize legacy states before enforcing the Runway task-state values.
alter table public.generations drop constraint if exists generations_status_check;
update public.generations
set status = case lower(status)
  when 'queued' then 'PENDING'
  when 'pending' then 'PENDING'
  when 'processing' then 'RUNNING'
  when 'running' then 'RUNNING'
  when 'throttled' then 'THROTTLED'
  when 'completed' then 'SUCCEEDED'
  when 'succeeded' then 'SUCCEEDED'
  when 'failed' then 'FAILED'
  when 'cancelled' then 'CANCELLED'
  else upper(status)
end
where status is not null;
alter table public.generations alter column status set default 'PENDING';
alter table public.generations add constraint generations_status_check
  check (status in ('PENDING','THROTTLED','RUNNING','SUCCEEDED','FAILED','CANCELLED'));

create index if not exists generations_user_created_idx on public.generations (user_id, created_at desc);
create index if not exists generations_runway_task_idx on public.generations (runway_task_id);

alter table public.profiles enable row level security;
alter table public.generations enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists "Users can read own profile" on public.profiles;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "Users can update own basic profile" on public.profiles;
create policy "Users can update own basic profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

revoke all on public.generations from anon, authenticated;
grant select on public.generations to authenticated;
grant insert (user_id, prompt, model, aspect_ratio, duration_seconds, status) on public.generations to authenticated;
grant update (runway_task_id, status, output_url, thumbnail_url, error) on public.generations to authenticated;

drop policy if exists generations_select_own on public.generations;
drop policy if exists generations_insert_own on public.generations;
drop policy if exists generations_update_own on public.generations;
drop policy if exists "Users can read own generations" on public.generations;
drop policy if exists "Users can create own generations" on public.generations;
drop policy if exists "Users can update own generations" on public.generations;
create policy "Users can read own generations" on public.generations
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users can create own generations" on public.generations
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users can update own generations" on public.generations
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

-- The trigger invokes this function internally; it is not a public RPC endpoint.
revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

commit;
