-- 가입 승인 때는 역할만 정한다. 시급·월급은 승인 뒤 직원 정보에서 따로 정한다.
create or replace function public.approve_staff(staff uuid, new_role public.staff_role, wage int default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if new_role = 'manager' and not is_admin() then raise exception 'only_admin_can_make_manager'; end if;
  update profiles set status = 'active', role = new_role, joined_at = (local_now())::date where id = staff and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  if wage is not null and wage > 0 then
    insert into staff_pay (staff_id, wage) values (staff, wage) on conflict (staff_id) do update set wage = excluded.wage;
  end if;
end $$;
