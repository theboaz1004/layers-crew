-- 관리자(시스템 점검·업데이트 담당)는 근무·급여에서 빠지고, 점장이 관리자 계정을 건드릴 수 없게 한다

create function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'active' and is_admin) $$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 동료 목록에 관리자 여부를 함께 (관리자는 근무표·출근 목록에서 빠지게)
create or replace view public.crew with (security_barrier) as
  select id, name, color, role, status, joined_at, is_admin from public.profiles where public.is_active() and status <> 'pending';

-- 점장은 직원의 이름·서류 날짜만 고칠 수 있다. 역할·상태·관리자 여부는 정해진 함수로만 바뀐다.
revoke update on public.profiles from authenticated;
grant update (name, color, health_cert, contract_end, probation_end) on public.profiles to authenticated;
drop policy profiles_mgr on public.profiles;
create policy profiles_mgr on public.profiles for update to authenticated
  using (public.is_manager() and (not is_admin or public.is_admin()) and (role <> 'manager' or public.is_admin() or id = auth.uid()))
  with check (public.is_manager());

-- 비밀번호 초기화: 관리자 계정은 아무도 초기화할 수 없고, 점장 계정은 관리자만 초기화한다
create or replace function public.reset_staff_password(staff uuid) returns text language plpgsql security definer set search_path = public, auth, extensions as $$
declare pw text := lpad((floor(random() * 1000000))::int::text, 6, '0'); t profiles;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  select * into t from profiles where id = staff;
  if t.id is null or t.is_admin or (t.role = 'manager' and not is_admin()) then raise exception 'forbidden'; end if;
  update auth.users set encrypted_password = crypt(pw, gen_salt('bf')) where id = staff;
  update profiles set must_change_pw = true where id = staff;
  return pw;
end $$;

-- 퇴사: 관리자는 퇴사 처리할 수 없고, 점장은 관리자만 퇴사 처리한다
create or replace function public.retire_staff(staff uuid) returns void language plpgsql security definer set search_path = public, auth as $$
declare t profiles;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if staff = auth.uid() then raise exception 'cannot_retire_self'; end if;
  select * into t from profiles where id = staff;
  if t.is_admin or (t.role = 'manager' and not is_admin()) then raise exception 'forbidden'; end if;
  update profiles set status = 'retired', retired_at = (local_now())::date where id = staff and status = 'active';
  if not found then raise exception 'not_active'; end if;
  delete from shifts where staff_id = staff and date > (local_now())::date;
  delete from push_subscriptions where staff_id = staff;
  update auth.users set banned_until = '2999-12-31'::timestamptz where id = staff;
end $$;
