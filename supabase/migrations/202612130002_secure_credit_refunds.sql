-- Keep credit refunds server-only and permit them only for failed generations.
create or replace function public.refund_video_credit(
  p_reference_id text,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_generation_id uuid;
begin
  if p_reference_id is null or p_user_id is null or length(p_reference_id) > 128 then
    return false;
  end if;

  select g.id into v_generation_id
  from public.generations g
  where g.id::text = p_reference_id
    and g.user_id = p_user_id
    and g.status = 'FAILED'
  for update;

  if not found then
    return false;
  end if;

  if not exists (
    select 1 from public.credit_transactions
    where user_id = p_user_id
      and reference_id = p_reference_id
      and amount = -1
  ) then
    return false;
  end if;

  if exists (
    select 1 from public.credit_transactions
    where user_id = p_user_id
      and reference_id = p_reference_id
      and amount = 1
  ) then
    return true;
  end if;

  update public.profiles
  set credits = credits + 1, updated_at = now()
  where id = p_user_id;

  insert into public.credit_transactions(user_id, amount, reason, reference_id)
  values (p_user_id, 1, 'video_generation_refund', p_reference_id);

  return true;
end;
$$;

-- The old user-callable refund RPC is no longer safe to expose.
revoke all on function public.refund_video_credit(text) from public, anon, authenticated;
revoke all on function public.refund_video_credit(text, uuid) from public, anon, authenticated;
grant execute on function public.refund_video_credit(text, uuid) to service_role;
