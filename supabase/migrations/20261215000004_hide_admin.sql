-- 관리자는 시스템만 관리한다: 직원들이 보는 동료 목록에서 관리자를 뺀다
create or replace view public.crew with (security_barrier) as
  select id, name, color, role, status, joined_at, is_admin from public.profiles
  where public.is_active() and status <> 'pending' and not is_admin;
