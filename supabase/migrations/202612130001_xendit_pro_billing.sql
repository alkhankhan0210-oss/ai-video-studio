alter table public.profiles
  add column if not exists plan text not null default 'free' check (plan in ('free','pro')),
  add column if not exists plan_expires_at timestamptz;

create table if not exists public.billing_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check (plan in ('pro_monthly')),
  amount integer not null check (amount > 0),
  currency text not null default 'IDR' check (currency = 'IDR'),
  credits integer not null check (credits > 0),
  status text not null default 'PENDING' check (status in ('PENDING','PAID','EXPIRED','FAILED')),
  reference_id text not null unique,
  xendit_invoice_id text unique,
  invoice_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists billing_orders_user_created_idx on public.billing_orders(user_id, created_at desc);
alter table public.billing_orders enable row level security;
revoke all on public.billing_orders from anon, authenticated;
grant select on public.billing_orders to authenticated;
grant insert (user_id, plan, amount, currency, credits, status, reference_id) on public.billing_orders to authenticated;
grant update (xendit_invoice_id, invoice_url) on public.billing_orders to authenticated;
drop policy if exists billing_orders_select_own on public.billing_orders;
create policy billing_orders_select_own on public.billing_orders for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists billing_orders_insert_own on public.billing_orders;
create policy billing_orders_insert_own on public.billing_orders for insert to authenticated with check ((select auth.uid()) = user_id and plan = 'pro_monthly' and amount = 49000 and credits = 50 and currency = 'IDR' and status = 'PENDING');
drop policy if exists billing_orders_update_own_pending on public.billing_orders;
create policy billing_orders_update_own_pending on public.billing_orders for update to authenticated using ((select auth.uid()) = user_id and status = 'PENDING') with check ((select auth.uid()) = user_id and status = 'PENDING');
create or replace function public.fulfill_paid_billing_order(p_order_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_order public.billing_orders%rowtype; v_expiry timestamptz;
begin
  update public.billing_orders set status = 'PAID', paid_at = now(), updated_at = now()
    where id = p_order_id and status = 'PENDING' returning * into v_order;
  if not found then return false; end if;
  select greatest(coalesce(plan_expires_at, now()), now()) + interval '30 days'
    into v_expiry from public.profiles where id = v_order.user_id;
  update public.profiles set plan = 'pro', plan_expires_at = coalesce(v_expiry, now() + interval '30 days'),
    credits = credits + v_order.credits, updated_at = now() where id = v_order.user_id;
  insert into public.credit_transactions(user_id, amount, reason, reference_id)
    values (v_order.user_id, v_order.credits, 'xendit_pro_purchase', v_order.reference_id) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.fulfill_paid_billing_order(uuid) from public, anon, authenticated;
grant execute on function public.fulfill_paid_billing_order(uuid) to service_role;
