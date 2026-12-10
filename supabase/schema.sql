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
  aspect_ratio text not null,
  duration_seconds integer not null,
  runway_task_id text,
  status text not null default 'PENDING',
  output_url text,
  thumbnail_url text,
  error text,
  created_at timestamptz not null default now()
);

-- Add columns safely when upgrading an existing generations table.
alter table public.generations
  add column if not exists aspect_ratio text,
  add column if not exists duration_seconds integer,
  add column if not exists runway_task_id text,
  add column if not exists thumbnail_url text,
  add column if not exists error text,
  add column if not exists created_at timestamptz not null default now();

-- Migrate values from the older column names when those columns exist.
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
  end if;
end;
$$;

create index if not exists generations_user_created_idx on public.generations (user_id, created_at desc);
create index if not exists generations_runway_task_idx on public.generations (runway_task_id);

alter table public.profiles enable row level security;
alter table public.generations enable row level security;

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select to authenticated using (auth.uid() = id);

revoke all on public.generations from anon, authenticated;
grant select on public.generations to authenticated;
grant insert (user_id, prompt, model, aspect_ratio, duration_seconds, status) on public.generations to authenticated;
grant update (runway_task_id, status, output_url, thumbnail_url, error) on public.generations to authenticated;

drop policy if exists generations_select_own on public.generations;
drop policy if exists generations_insert_own on public.generations;
drop policy if exists generations_update_own on public.generations;
create policy generations_select_own on public.generations for select to authenticated using (auth.uid() = user_id);
create policy generations_insert_own on public.generations for insert to authenticated with check (auth.uid() = user_id);
create policy generations_update_own on public.generations for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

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

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

commit;
