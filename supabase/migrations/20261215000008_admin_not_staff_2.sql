update public.profiles set role = 'admin', joined_at = null where is_admin;
delete from public.staff_pay where staff_id in (select id from public.profiles where is_admin);
delete from public.shifts where staff_id in (select id from public.profiles where is_admin);
delete from public.attendance where staff_id in (select id from public.profiles where is_admin);
alter table public.profiles add constraint admin_role_matches check ((role = 'admin') = is_admin);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'); first boolean; palette text[] := array['#1f3d2e','#d0843a','#3f6fd1','#8e59b8','#c24b4b','#2b8c95','#a7792b','#5b6b3a'];
begin
  first := not exists (select 1 from profiles);
  if not first and upper(coalesce(m->>'join_code', '')) <> (select join_code from settings) then raise exception 'invalid_join_code'; end if;
  if coalesce((m->>'consent_privacy')::boolean, false) is false then raise exception 'consent_required'; end if;
  if not first and coalesce((m->>'consent_location')::boolean, false) is false then raise exception 'consent_required'; end if;
  insert into profiles (id, name, phone, status, role, is_admin, joined_at, color, consent_privacy_at, consent_location_at)
  values (new.id, trim(m->>'name'), regexp_replace(m->>'phone', '\D', '', 'g'),
          (case when first then 'active' else 'pending' end)::staff_status, (case when first then 'admin' else 'part' end)::staff_role, first,
          null, palette[1 + (select count(*) from profiles) % array_length(palette, 1)], now(),
          case when first then null else now() end);
  return new;
end $$;

-- 관리자 역할은 승인으로 줄 수 없다
create or replace function public.approve_staff(staff uuid, new_role public.staff_role, wage int default null) returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if new_role = 'admin' then raise exception 'forbidden'; end if;
  if new_role = 'manager' and not is_admin() then raise exception 'only_admin_can_make_manager'; end if;
  update profiles set status = 'active', role = new_role, joined_at = (local_now())::date where id = staff and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  if wage is not null and wage > 0 then
    insert into staff_pay (staff_id, wage) values (staff, wage) on conflict (staff_id) do update set wage = excluded.wage;
  end if;
end $$;
