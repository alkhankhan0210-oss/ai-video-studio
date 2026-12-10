begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'user' check (role in ('user', 'admin')),
  credits integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles for select to authenticated using (auth.uid() = id);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 3 and 1000),
  model text not null,
  ratio text not null,
  duration integer not null,
  provider_task_id text,
  status text not null default 'PENDING',
  output_url text,
  error text,
  created_at timestamptz not null default now()
);

create index if not exists generations_user_created_idx on public.generations (user_id, created_at desc);
create index if not exists generations_task_idx on public.generations (provider_task_id);

alter table public.generations enable row level security;
revoke all on public.generations from anon, authenticated;
grant select on public.generations to authenticated;
grant insert (user_id, prompt, model, ratio, duration, status) on public.generations to authenticated;
-- Starter: users may update status fields on their own rows; move to a server-only role before production.
grant update (provider_task_id, status, output_url, error) on public.generations to authenticated;

drop policy if exists "generations_select_own" on public.generations;
drop policy if exists "generations_insert_own" on public.generations;
drop policy if exists "generations_update_own" on public.generations;
create policy "generations_select_own" on public.generations for select to authenticated using (auth.uid() = user_id);
create policy "generations_insert_own" on public.generations for insert to authenticated with check (auth.uid() = user_id);
create policy "generations_update_own" on public.generations for update to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

commit;
