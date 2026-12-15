-- 1) 매장 쉬는 요일 (0=월 … 6=일). 기본: 일요일 휴무
alter table public.settings add column if not exists closed_days int[] not null default '{6}';
alter table public.settings drop constraint if exists closed_days_range;
alter table public.settings add constraint closed_days_range check (closed_days <@ '{0,1,2,3,4,5,6}'::int[]);

-- 2) 관리자는 직원이 아니므로 출퇴근을 기록하지 않는다 (직원 화면 미리 보기에서 눌러도 저장 안 됨)
create or replace function public.punch(kind text, lat double precision default null, lng double precision default null, accuracy double precision default null)
returns table (at timestamptz, loc text, dist int) language plpgsql security definer set search_path = public as $$
declare st settings; d date := (local_now())::date; l text := 'unknown'; m int; a attendance;
begin
  if not is_active() then raise exception 'not_active'; end if;
  if is_admin() then raise exception 'admin_no_punch'; end if;
  if kind not in ('in', 'out') then raise exception 'bad_kind'; end if;
  select * into st from settings;
  if st.loc_check and lat is not null and lng is not null and st.lat is not null then
    m := round(dist_m(lat, lng, st.lat, st.lng));
    l := case when m <= st.radius + least(coalesce(accuracy, 0), 80) then 'store' else 'outside' end;
  elsif not st.loc_check then m := null;
  end if;
  select * into a from attendance where staff_id = auth.uid() and date = d;
  if kind = 'in' then
    if a.in_at is not null then raise exception 'already_in'; end if;
    insert into attendance (staff_id, date, in_at, in_loc, in_dist) values (auth.uid(), d, now(), l, m)
      on conflict (staff_id, date) do update set in_at = excluded.in_at, in_loc = excluded.in_loc, in_dist = excluded.in_dist;
  else
    if a.in_at is null then raise exception 'not_in'; end if;
    if a.out_at is not null then raise exception 'already_out'; end if;
    update attendance set out_at = now(), out_loc = l, out_dist = m where id = a.id;
  end if;
  return query select now(), l, m;
end $$;

-- 미리 보기에서 잘못 남은 관리자 출퇴근 기록 정리
delete from public.attendance where staff_id in (select id from public.profiles where is_admin);
