-- 휴무 요청 마감일 · 근무표 확정 알림 · 출퇴근 기록 수정 요청 · 매일 아침 알림(서류 만료, 빠진 기록, 월말, 마감일)

-- ───────── 휴무 요청 마감일 (매월 N일까지 다음 달 휴무 요청, 0 = 정하지 않음)
alter table public.settings add column if not exists req_deadline int not null default 20;
alter table public.settings drop constraint if exists req_deadline_range;
alter table public.settings add constraint req_deadline_range check (req_deadline between 0 and 28);

create or replace function public.dow_ko(d date) returns text language sql immutable as $$
  select (array['일','월','화','수','목','금','토'])[extract(dow from d)::int + 1]
$$;
create or replace function public.md_ko(d date) returns text language sql immutable as $$
  select to_char(d, 'FMMM.FMDD') || '(' || public.dow_ko(d) || ')'
$$;

-- ───────── 근무표 확정
create table if not exists public.roster_published (
  week date primary key check (extract(isodow from week) = 1),
  published_at timestamptz not null default now(),
  published_by uuid references public.profiles (id) on delete set null
);
alter table public.roster_published enable row level security;
revoke all on public.roster_published from anon;
grant select on public.roster_published to authenticated;
drop policy if exists rp_read on public.roster_published;
create policy rp_read on public.roster_published for select to authenticated using (public.is_active());

-- 점장이 "직원에게 알리기"를 누르면: 확정 표시 + 그 주에 근무가 있는 직원에게 알림
create or replace function public.publish_week(monday date) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if extract(isodow from monday) <> 1 then raise exception 'bad_week'; end if;
  insert into roster_published (week, published_by) values (monday, auth.uid())
    on conflict (week) do update set published_at = now(), published_by = auth.uid();
  insert into push_queue (staff_id, title, body, url)
  select distinct s.staff_id, '근무표가 나왔어요', md_ko(monday) || ' ~ ' || md_ko(monday + 6) || ' 근무를 확인해 주세요', '/s/schedule'
  from shifts s join profiles p on p.id = s.staff_id and p.status = 'active' and not p.is_admin
  where s.date between monday and monday + 6;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function public.publish_week(date) from public, anon;
grant execute on function public.publish_week(date) to authenticated;

-- 확정된 주의 근무가 바뀌면 그 직원에게만 알림 (1분 안에 여러 번 고치면 알림 하나로 묶음)
create or replace function public.on_shift_push() returns trigger language plpgsql security definer set search_path = public as $$
declare sid uuid := coalesce(new.staff_id, old.staff_id); d date := coalesce(new.date, old.date); b text; q push_queue;
begin
  if d < (local_now())::date then return null; end if;
  if not exists (select 1 from roster_published where week = d - (extract(isodow from d)::int - 1)) then return null; end if;
  if not exists (select 1 from profiles where id = sid and status = 'active') then return null; end if;
  if tg_op = 'DELETE' and exists (select 1 from requests r where r.staff_id = sid and r.date = d and r.type = '휴무' and r.status = '승인') then return null; end if; -- 휴무 승인 알림이 따로 감
  if tg_op = 'UPDATE' and new.date = old.date and new.start_time = old.start_time and new.end_time = old.end_time and new.brk = old.brk and new.position = old.position then return null; end if;
  b := md_ko(d) || ' ' || case
    when tg_op = 'DELETE' then '근무가 빠졌어요'
    when tg_op = 'INSERT' then '근무가 생겼어요 · ' || to_char(new.start_time, 'HH24:MI') || '–' || to_char(new.end_time, 'HH24:MI')
    else '근무가 ' || to_char(new.start_time, 'HH24:MI') || '–' || to_char(new.end_time, 'HH24:MI') || '로 바뀌었어요' end;
  select * into q from push_queue where staff_id = sid and title = '근무 변경' and sent_at is null order by id desc limit 1;
  if q.id is null then
    insert into push_queue (staff_id, title, body, url) values (sid, '근무 변경', b, '/s/schedule');
  elsif split_part(q.body, ' ', 1) = md_ko(d) then
    update push_queue set body = b where id = q.id;
  else
    update push_queue set body = '근무가 여러 날 바뀌었어요. 일정에서 확인해 주세요' where id = q.id;
  end if;
  return null;
end $$;
drop trigger if exists shift_push on public.shifts;
create trigger shift_push after insert or update or delete on public.shifts for each row execute function public.on_shift_push();

-- ───────── 출퇴근 기록 수정 요청 (직원 → 점장 승인)
create table if not exists public.att_fix (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  date date not null,
  new_in time, new_out time,
  memo text not null default '' check (char_length(memo) <= 100),
  status text not null default '대기' check (status in ('대기', '승인', '반려')),
  decided_by uuid references public.profiles (id) on delete set null, decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (new_in is not null or new_out is not null),
  check (new_in is null or new_out is null or new_out > new_in)
);
create unique index if not exists att_fix_one_pending on public.att_fix (staff_id, date) where status = '대기';
alter table public.att_fix enable row level security;
revoke all on public.att_fix from anon;
grant select, insert, delete on public.att_fix to authenticated;
drop policy if exists fix_read on public.att_fix;
drop policy if exists fix_insert on public.att_fix;
drop policy if exists fix_cancel on public.att_fix;
create policy fix_read on public.att_fix for select to authenticated using ((staff_id = auth.uid() and public.is_active()) or public.is_manager());
create policy fix_insert on public.att_fix for insert to authenticated with check (
  staff_id = auth.uid() and public.is_active() and not public.is_admin() and status = '대기' and decided_by is null
  and date <= (public.local_now())::date and date >= (public.local_now())::date - 31);
create policy fix_cancel on public.att_fix for delete to authenticated using (staff_id = auth.uid() and status = '대기');

create or replace function public.decide_fix(req uuid, decision text) returns void language plpgsql security definer set search_path = public as $$
declare r att_fix; a attendance;
begin
  if not is_manager() then raise exception 'forbidden'; end if;
  if decision not in ('승인', '반려') then raise exception 'bad_decision'; end if;
  update att_fix set status = decision, decided_by = auth.uid(), decided_at = now() where id = req and status = '대기' returning * into r;
  if r.id is null then raise exception 'not_pending'; end if;
  if decision = '승인' then
    select * into a from attendance where staff_id = r.staff_id and date = r.date;
    perform edit_attendance(r.staff_id, r.date,
      coalesce((r.date + r.new_in) at time zone 'Asia/Seoul', a.in_at),
      coalesce((r.date + r.new_out) at time zone 'Asia/Seoul', a.out_at),
      '직원 요청' || coalesce(nullif(': ' || trim(r.memo), ': '), ''));
  end if;
end $$;
revoke execute on function public.decide_fix(uuid, text) from public, anon;
grant execute on function public.decide_fix(uuid, text) to authenticated;

create or replace function public.on_fix_push() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform notify_managers('기록 수정 요청', (select name from profiles where id = new.staff_id) || ' · ' || md_ko(new.date)
      || coalesce(' · 출근 ' || to_char(new.new_in, 'HH24:MI'), '') || coalesce(' · 퇴근 ' || to_char(new.new_out, 'HH24:MI'), ''), '/m/schedule?tab=req');
  elsif old.status = '대기' and new.status <> '대기' then
    insert into push_queue (staff_id, title, body, url) values (new.staff_id, '기록 수정 ' || new.status,
      md_ko(new.date) || ' 출퇴근 기록 수정 요청이 ' || new.status || '됐어요.', '/s');
  end if;
  return new;
end $$;
drop trigger if exists fix_push on public.att_fix;
create trigger fix_push after insert or update of status on public.att_fix for each row execute function public.on_fix_push();

-- ───────── 매일 아침 10시 알림
create or replace function public.daily_pushes(d date default (public.local_now())::date) returns int language plpgsql security definer set search_path = public as $$
declare st settings; n int := 0; c int; pr record; y date := d - 1; pm date; cnt int; left_days int; k record;
begin
  select * into st from settings;

  -- 1) 서류 만료: 30일 전, 7일 전, 당일 → 점장 (보건증은 본인에게도)
  for pr in select * from profiles where status = 'active' and not is_admin loop
    for k in select * from (values ('보건증', pr.health_cert, '만료돼요'), ('근로계약', pr.contract_end, '끝나요'), ('수습', pr.probation_end, '끝나요')) v(kind, dt, verb) loop
      continue when k.dt is null;
      left_days := k.dt - d;
      continue when left_days not in (30, 7, 0);
      perform notify_managers('서류 확인', pr.name || '님 ' || k.kind || '이 ' || case when left_days = 0 then '오늘 ' else left_days || '일 뒤 ' || md_ko(k.dt) || '에 ' end || k.verb, '/m/staff/' || pr.id);
      n := n + 1;
      if k.kind = '보건증' and left_days > 0 and pr.role <> 'manager' then
        insert into push_queue (staff_id, title, body, url) values (pr.id, '보건증 만료 ' || left_days || '일 전', '새 보건증을 받아 점장님께 알려 주세요 · ' || md_ko(k.dt) || ' 만료', '/s/me');
        n := n + 1;
      end if;
    end loop;
  end loop;

  -- 2) 어제 빠진 출퇴근 기록 → 본인 (이미 수정 요청을 보낸 날은 빼고)
  insert into push_queue (staff_id, title, body, url)
  select a.staff_id, '퇴근 기록이 없어요', md_ko(y) || ' 퇴근 기록이 없어요. 앱에서 퇴근 시간을 알려 주세요', '/s'
  from attendance a join profiles p on p.id = a.staff_id and p.status = 'active' and not p.is_admin
  where a.date = y and a.in_at is not null and a.out_at is null
    and not exists (select 1 from att_fix f where f.staff_id = a.staff_id and f.date = y and f.status = '대기');
  get diagnostics c = row_count; n := n + c;
  insert into push_queue (staff_id, title, body, url)
  select s.staff_id, '출근 기록이 없어요', md_ko(y) || ' 근무 기록이 없어요. 일했다면 앱에서 시간을 알려 주세요', '/s'
  from shifts s join profiles p on p.id = s.staff_id and p.status = 'active' and not p.is_admin
  where s.date = y
    and not exists (select 1 from attendance a where a.staff_id = s.staff_id and a.date = y and a.in_at is not null)
    and not exists (select 1 from requests r where r.staff_id = s.staff_id and r.date = y and r.type = '휴무' and r.status = '승인')
    and not exists (select 1 from att_fix f where f.staff_id = s.staff_id and f.date = y and f.status = '대기');
  get diagnostics c = row_count; n := n + c;

  -- 3) 매월 1일 → 점장: 지난달 출퇴근 기록 보내기
  if extract(day from d) = 1 then
    pm := date_trunc('month', d - 1)::date;
    select count(*) into cnt from (
      select s.staff_id from shifts s join profiles p on p.id = s.staff_id and not p.is_admin
      where s.date between pm and d - 1
        and not exists (select 1 from attendance a where a.staff_id = s.staff_id and a.date = s.date and a.in_at is not null)
        and not exists (select 1 from requests r where r.staff_id = s.staff_id and r.date = s.date and r.type = '휴무' and r.status = '승인')
      union all
      select a.staff_id from attendance a join profiles p on p.id = a.staff_id and not p.is_admin
      where a.date between pm and d - 1 and a.in_at is not null and a.out_at is null) x;
    perform notify_managers('출퇴근 기록 보내기', to_char(pm, 'FMMM') || '월 출퇴근 기록을 노무사님께 보낼 차례예요'
      || case when cnt > 0 then ' · 빠진 기록 ' || cnt || '건 먼저 확인해 주세요' else '' end, '/m/more/records');
    n := n + 1;
  end if;

  -- 4) 휴무 요청 마감: 3일 전 → 직원, 다음 날 → 점장
  if st.req_deadline > 3 and extract(day from d) = st.req_deadline - 3 then
    insert into push_queue (staff_id, title, body, url)
    select id, '휴무 요청 마감 3일 전', to_char((date_trunc('month', d) + interval '1 month')::date, 'FMMM') || '월 휴무는 ' || st.req_deadline || '일까지 요청해 주세요', '/s/schedule'
    from profiles where status = 'active' and not is_admin and role <> 'manager';
    get diagnostics c = row_count; n := n + c;
  end if;
  if st.req_deadline > 0 and extract(day from d) = st.req_deadline + 1 then
    select count(*) into cnt from requests where status = '대기';
    perform notify_managers('휴무 요청 마감', '다음 달 휴무 요청을 마감했어요' || case when cnt > 0 then ' · 대기 ' || cnt || '건' else '' end || ' · 근무표를 짜 주세요', '/m/schedule?tab=req');
    n := n + 1;
  end if;
  return n;
end $$;
revoke execute on function public.daily_pushes(date) from public, anon, authenticated;

select cron.unschedule('daily-pushes') where exists (select 1 from cron.job where jobname = 'daily-pushes');
select cron.schedule('daily-pushes', '0 1 * * *', 'select public.daily_pushes()'); -- 매일 01:00 UTC = 오전 10시 (한국)
